import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, type Food } from '../db'
import { emptyRow, parseFoodText, type FoodRow } from '../lib/foodImport'
import { round1 } from '../lib/nutrition'
import { IconPlus, IconTrash } from '../components/Icons'

const n = (s: string) => {
  const v = Number(String(s).replace(',', '.'))
  return Number.isFinite(v) ? v : 0
}
const FIELDS: [keyof FoodRow, string][] = [['basis', 'per g'], ['kcal', 'kkal'], ['protein', 'prot'], ['carbs', 'karbo'], ['fat', 'lemak']]

export default function BulkFoodAdd() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<FoodRow[]>([emptyRow(), emptyRow(), emptyRow()])
  const [paste, setPaste] = useState('')
  const [showPaste, setShowPaste] = useState(false)
  const [skipDupes, setSkipDupes] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const existing = useLiveQuery(async () => new Set((await db.foods.toArray()).map((f) => f.name.toLowerCase())), [])

  const filled = rows.filter((r) => r.name.trim() && r.kcal.trim() !== '' && n(r.basis) > 0)
  const dupes = useMemo(() => new Set(filled.filter((r) => existing?.has(r.name.trim().toLowerCase())).map((r) => r.name.trim().toLowerCase())), [filled, existing])
  const toSave = skipDupes ? filled.filter((r) => !dupes.has(r.name.trim().toLowerCase())) : filled

  const upd = (i: number, patch: Partial<FoodRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  function loadText(text: string) {
    const { rows: parsed, usedHeader } = parseFoodText(text)
    if (!parsed.length) return setMsg('Tidak ada baris yang bisa dibaca. Pastikan tiap baris berisi minimal nama dan kalori.')
    const kept = rows.filter((r) => r.name.trim())
    setRows([...kept, ...parsed])
    setMsg(`${parsed.length} baris dibaca${usedHeader ? ' (memakai judul kolom)' : ''}. Periksa lalu simpan.`)
    setPaste('')
    setShowPaste(false)
  }
  async function loadFile(f: File | undefined) {
    if (f) loadText(await f.text())
  }

  async function save() {
    if (!toSave.length) return
    setBusy(true)
    const foods: Food[] = toSave.map((r) => {
      const f = 100 / n(r.basis)
      const servings = []
      if (r.servingLabel.trim() && n(r.servingGrams) > 0) servings.push({ label: r.servingLabel.trim(), grams: n(r.servingGrams) })
      if (n(r.basis) !== 100 && !servings.some((s) => s.grams === n(r.basis))) servings.unshift({ label: '1 sajian', grams: n(r.basis) })
      return {
        name: r.name.trim(), kcal: Math.round(n(r.kcal) * f), protein: round1(n(r.protein) * f), carbs: round1(n(r.carbs) * f), fat: round1(n(r.fat) * f),
        servings, source: 'custom', favorite: 0, uses: 0,
      }
    })
    await db.foods.bulkAdd(foods)
    setBusy(false)
    navigate('/database-makanan', { replace: true })
  }

  return (
    <>
      <TopBar back title="Tambah banyak makanan" right={<span />} />
      <main>
        <section className="card stack">
          <div className="row wrap">
            <button className="grow" onClick={() => setShowPaste(!showPaste)}>Tempel teks / tabel</button>
            <label className="btn grow">Impor file CSV<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden onChange={(e) => loadFile(e.target.files?.[0])} /></label>
          </div>
          {showPaste && (
            <div className="stack">
              <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)}
                placeholder={'Satu makanan per baris:\nnama; kkal; protein; karbo; lemak; per gram; porsi; gram porsi\n\nContoh:\nGranola X; 130; 3; 20; 4.5; 30\nNasi pecel bu Sri; 140; 5; 18; 6; 100; 1 porsi; 300'} />
              <button className="btn-primary" onClick={() => loadText(paste)} disabled={!paste.trim()}>Baca</button>
            </div>
          )}
          <p className="tiny muted" style={{ margin: 0 }}>
            Bisa salin langsung dari Excel/Google Sheets. "per gram" = takaran di label gizi (kosongkan untuk 100 g).
            File CSV dengan judul kolom (mis. name, calories, proteins, carbohydrate, fat) dikenali otomatis.
          </p>
          {msg && <div className="small">{msg}</div>}
        </section>

        {rows.map((r, i) => {
          const dup = r.name.trim() && dupes.has(r.name.trim().toLowerCase())
          return (
            <section key={i} className="card stack" style={{ gap: 6, padding: 10 }}>
              <div className="row">
                <span className="tiny muted" style={{ width: 18 }}>{i + 1}</span>
                <input placeholder="Nama makanan" value={r.name} onChange={(e) => upd(i, { name: e.target.value })} />
                <button className="icon-btn" aria-label="Hapus baris" onClick={() => setRows(rows.filter((_, j) => j !== i))}><IconTrash /></button>
              </div>
              <div className="grid4" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                {FIELDS.map(([k, l]) => (
                  <label key={k} className="field tiny">{l}
                    <input type="number" inputMode="decimal" value={r[k]} style={{ padding: '6px 4px', textAlign: 'center' }} onChange={(e) => upd(i, { [k]: e.target.value })} />
                  </label>
                ))}
              </div>
              <div className="row">
                <input placeholder="Porsi (opsional), mis. 1 mangkuk" value={r.servingLabel} onChange={(e) => upd(i, { servingLabel: e.target.value })} />
                <input style={{ width: 80 }} type="number" inputMode="decimal" placeholder="gram" value={r.servingGrams} onChange={(e) => upd(i, { servingGrams: e.target.value })} />
              </div>
              {dup && <div className="tiny warn">Nama ini sudah ada di database.</div>}
            </section>
          )
        })}
        <button onClick={() => setRows([...rows, emptyRow()])}><IconPlus width={18} /> Tambah baris</button>

        {dupes.size > 0 && (
          <label className="check small"><input type="checkbox" checked={skipDupes} onChange={(e) => setSkipDupes(e.target.checked)} /> Lewati {dupes.size} makanan yang namanya sudah ada</label>
        )}
        <button className="btn-primary" onClick={save} disabled={busy || !toSave.length}>
          Simpan {toSave.length} makanan
        </button>
      </main>
    </>
  )
}
