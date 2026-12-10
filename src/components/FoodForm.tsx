import { useState } from 'react'
import { db, type Food, type Serving } from '../db'
import { round1 } from '../lib/nutrition'
import { IconPlus, IconTrash } from './Icons'

export type FoodDraft = Partial<Food> & { name?: string }

const n = (s: string) => {
  const v = Number(s.replace(',', '.'))
  return Number.isFinite(v) ? v : 0
}

/** Form tambah/edit makanan. Nutrition facts bisa diisi per 100 g atau per sajian (dikonversi ke per 100 g). */
export function FoodForm({ initial, onSaved, onCancel }: { initial: FoodDraft; onSaved: (food: Food) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial.name ?? '')
  const [brand, setBrand] = useState(initial.brand ?? '')
  const [basis, setBasis] = useState('100')
  const [kcal, setKcal] = useState(initial.kcal?.toString() ?? '')
  const [protein, setProtein] = useState(initial.protein?.toString() ?? '')
  const [carbs, setCarbs] = useState(initial.carbs?.toString() ?? '')
  const [fat, setFat] = useState(initial.fat?.toString() ?? '')
  const [servings, setServings] = useState<{ label: string; grams: string }[]>(
    (initial.servings ?? []).map((s) => ({ label: s.label, grams: String(s.grams) })),
  )
  const [err, setErr] = useState('')

  async function save() {
    const b = n(basis)
    if (!name.trim()) return setErr('Nama wajib diisi.')
    if (!b) return setErr('Takaran nutrition facts harus lebih dari 0 g.')
    if (kcal.trim() === '') return setErr('Kalori wajib diisi.')
    const f = 100 / b
    const sv: Serving[] = servings.filter((s) => s.label.trim() && n(s.grams) > 0).map((s) => ({ label: s.label.trim(), grams: n(s.grams) }))
    if (b !== 100 && !sv.some((s) => s.grams === b)) sv.unshift({ label: '1 sajian', grams: b })
    const food: Food = {
      ...(initial as Food),
      name: name.trim(),
      brand: brand.trim() || undefined,
      kcal: Math.round(n(kcal) * f),
      protein: round1(n(protein) * f),
      carbs: round1(n(carbs) * f),
      fat: round1(n(fat) * f),
      servings: sv,
      source: initial.source ?? 'custom',
      favorite: initial.favorite ?? 0,
      uses: initial.uses ?? 0,
    }
    const id = await db.foods.put(food)
    onSaved({ ...food, id })
  }

  return (
    <div className="stack">
      <h2>{initial.id ? 'Edit makanan' : 'Makanan baru'}</h2>
      <label className="field">Nama<input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Nasi pecel buatan rumah" /></label>
      <label className="field">Merek (opsional)<input value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
      {initial.barcode && <div className="small muted">Barcode: {initial.barcode}</div>}
      <label className="field">
        Nutrition facts per … gram
        <input type="number" inputMode="decimal" value={basis} onChange={(e) => setBasis(e.target.value)} />
      </label>
      <p className="tiny muted" style={{ margin: 0 }}>Isi sesuai label kemasan, mis. "per sajian 30 g" → isi 30. Disimpan otomatis sebagai per 100 g.</p>
      <div className="grid2">
        <label className="field">Kalori (kkal)<input type="number" inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
        <label className="field">Protein (g)<input type="number" inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} /></label>
        <label className="field">Karbohidrat (g)<input type="number" inputMode="decimal" value={carbs} onChange={(e) => setCarbs(e.target.value)} /></label>
        <label className="field">Lemak (g)<input type="number" inputMode="decimal" value={fat} onChange={(e) => setFat(e.target.value)} /></label>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <div className="row between"><span className="small muted">Ukuran porsi (opsional)</span>
          <button className="btn-sm" onClick={() => setServings([...servings, { label: '', grams: '' }])}><IconPlus width={16} /> Porsi</button>
        </div>
        {servings.map((s, i) => (
          <div className="row" key={i}>
            <input placeholder="mis. 1 mangkuk" value={s.label} onChange={(e) => setServings(servings.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input style={{ width: 90 }} type="number" inputMode="decimal" placeholder="gram" value={s.grams} onChange={(e) => setServings(servings.map((x, j) => (j === i ? { ...x, grams: e.target.value } : x)))} />
            <button className="icon-btn" aria-label="Hapus porsi" onClick={() => setServings(servings.filter((_, j) => j !== i))}><IconTrash /></button>
          </div>
        ))}
      </div>
      {err && <div className="error">{err}</div>}
      <div className="row">
        <button className="grow" onClick={onCancel}>Batal</button>
        <button className="btn-primary grow" onClick={save}>Simpan</button>
      </div>
    </div>
  )
}
