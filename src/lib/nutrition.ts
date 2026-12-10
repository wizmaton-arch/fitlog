import type { Profile, WeightEntry } from '../db'

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'Jarang bergerak (kerja duduk)' },
  { value: 1.375, label: 'Ringan (latihan 1–3x/minggu)' },
  { value: 1.55, label: 'Sedang (latihan 3–5x/minggu)' },
  { value: 1.725, label: 'Aktif (latihan 6–7x/minggu)' },
]

export const RATES = [0.25, 0.5, 0.75, 1]

export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
  bmr: number
  tdee: number
  floored: boolean
  manual: boolean
}

/** Mifflin-St Jeor + faktor aktivitas, lalu defisit sesuai target turun per minggu. */
export function computeTargets(p: Profile, weightKg: number): Targets {
  const age = new Date().getFullYear() - p.birthYear
  const bmr = 10 * weightKg + 6.25 * p.heightCm - 5 * age + (p.sex === 'pria' ? 5 : -161)
  const tdee = bmr * p.activity
  const deficit = (p.ratePerWeek * 7700) / 7
  const floor = p.sex === 'pria' ? 1500 : 1200
  const raw = Math.round((tdee - deficit) / 10) * 10
  const kcal = Math.max(floor, raw)
  if (p.manual) {
    return { ...p.manual, bmr: Math.round(bmr), tdee: Math.round(tdee), floored: false, manual: true }
  }
  // Protein 1,8 g per kg berat target, lemak 27% kalori, sisanya karbohidrat.
  const protein = Math.round(1.8 * Math.min(p.goalWeight || weightKg, weightKg))
  const fat = Math.round((kcal * 0.27) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat, bmr: Math.round(bmr), tdee: Math.round(tdee), floored: raw < floor, manual: false }
}

/** Rata-rata bergerak 7 hari (berdasarkan tanggal, bukan jumlah entri). */
export function movingAverage(entries: WeightEntry[], days = 7): { date: string; kg: number; avg: number }[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((e) => {
    const t = Date.parse(e.date)
    const win = sorted.filter((x) => {
      const dt = (t - Date.parse(x.date)) / 86400000
      return dt >= 0 && dt < days
    })
    const avg = win.reduce((s, x) => s + x.kg, 0) / win.length
    return { date: e.date, kg: e.kg, avg: Math.round(avg * 10) / 10 }
  })
}

/** Laju perubahan berat (kg/minggu) dari regresi linear N hari terakhir. */
export function weeklyRate(entries: WeightEntry[], days = 28): number | null {
  if (entries.length < 2) return null
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  const last = Date.parse(sorted[sorted.length - 1].date)
  const pts = sorted
    .map((e) => ({ x: (Date.parse(e.date) - last) / 86400000, y: e.kg }))
    .filter((p) => p.x > -days)
  if (pts.length < 3 || pts[0].x > -7) return null
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.x, 0) / n
  const my = pts.reduce((s, p) => s + p.y, 0) / n
  const num = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0)
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
  if (den === 0) return null
  return (num / den) * 7
}

export function round1(n: number) {
  return Math.round(n * 10) / 10
}

export function scale(food: { kcal: number; protein: number; carbs: number; fat: number }, grams: number) {
  const f = grams / 100
  return {
    kcal: Math.round(food.kcal * f),
    protein: round1(food.protein * f),
    carbs: round1(food.carbs * f),
    fat: round1(food.fat * f),
  }
}
