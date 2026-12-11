// Parser untuk menambah banyak makanan sekaligus dari teks yang ditempel atau file CSV.
// Mendukung pemisah tab (salin dari Excel/Google Sheets), titik koma, atau koma, dengan
// atau tanpa baris judul kolom.

export interface FoodRow {
  name: string
  basis: string // nutrition facts per … gram
  kcal: string
  protein: string
  carbs: string
  fat: string
  servingLabel: string
  servingGrams: string
}

export const emptyRow = (): FoodRow => ({ name: '', basis: '100', kcal: '', protein: '', carbs: '', fat: '', servingLabel: '', servingGrams: '' })

type Field = keyof FoodRow
const ALIASES: Record<Field, string[]> = {
  name: ['name', 'nama', 'makanan', 'food', 'nama makanan', 'product_name'],
  kcal: ['calories', 'calorie', 'kalori', 'energi', 'energy', 'kkal', 'kcal', 'energy-kcal_100g'],
  protein: ['proteins', 'protein', 'proteins_100g'],
  carbs: ['carbohydrate', 'carbohydrates', 'karbohidrat', 'karbo', 'carbs', 'kh', 'carbohydrates_100g'],
  fat: ['fat', 'fats', 'lemak', 'fat_100g'],
  basis: ['per', 'per gram', 'gram', 'takaran', 'basis', 'per (g)'],
  servingLabel: ['porsi', 'serving', 'nama porsi', 'ukuran porsi'],
  servingGrams: ['gram porsi', 'porsi (g)', 'porsi gram', 'serving_g', 'serving grams', 'serving_quantity'],
}
// Urutan kolom bila tidak ada judul.
const POSITIONAL: Field[] = ['name', 'kcal', 'protein', 'carbs', 'fat', 'basis', 'servingLabel', 'servingGrams']

function splitLine(line: string, delim: string): string[] {
  if (delim === '\t') return line.split('\t').map((c) => c.trim())
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === delim) { out.push(cur.trim()); cur = '' }
    else cur += ch
  }
  out.push(cur.trim())
  return out
}

function detectDelim(lines: string[]): string {
  const sample = lines.slice(0, 5).join('\n')
  if (sample.includes('\t')) return '\t'
  if (sample.includes(';')) return ';'
  return ','
}

const isNum = (s: string) => s.trim() !== '' && Number.isFinite(Number(s.replace(',', '.')))
const clean = (s: string) => s.replace(/^"|"$/g, '').trim()

export function parseFoodText(text: string): { rows: FoodRow[]; usedHeader: boolean } {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim())
  if (!lines.length) return { rows: [], usedHeader: false }
  const delim = detectDelim(lines)
  const first = splitLine(lines[0], delim).map((c) => clean(c).toLowerCase())

  // Baris judul = ada sel yang cocok dengan nama kolom yang dikenal.
  const map: Partial<Record<Field, number>> = {}
  first.forEach((h, i) => {
    for (const [field, names] of Object.entries(ALIASES) as [Field, string[]][]) {
      if (map[field] === undefined && names.includes(h)) map[field] = i
    }
  })
  const usedHeader = map.name !== undefined && map.kcal !== undefined
  const dataLines = usedHeader ? lines.slice(1) : lines

  const rows: FoodRow[] = []
  for (const line of dataLines) {
    const cells = splitLine(line, delim).map(clean)
    const get = (f: Field) => {
      const idx = usedHeader ? map[f] : POSITIONAL.indexOf(f)
      return idx === undefined || idx < 0 ? '' : cells[idx] ?? ''
    }
    // Koma desimal (4,5) → titik (4.5) agar tampil di kolom angka.
    const num = (f: Field) => get(f).replace(',', '.')
    const row: FoodRow = {
      name: get('name'),
      basis: isNum(get('basis')) ? num('basis') : '100',
      kcal: num('kcal'),
      protein: num('protein'),
      carbs: num('carbs'),
      fat: num('fat'),
      servingLabel: get('servingLabel'),
      servingGrams: num('servingGrams'),
    }
    if (!row.name || !isNum(row.kcal)) continue
    rows.push(row)
  }
  return { rows, usedHeader }
}
