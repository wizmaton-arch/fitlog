import { useState } from 'react'
import { db, MEALS, type Food, type Meal } from '../db'
import { scale } from '../lib/nutrition'
import { IconEdit, IconStar } from './Icons'

/** Pilih jumlah porsi/gram lalu tambahkan ke log. */
export function FoodAmount({ food, meal: initialMeal, date, onDone, onEdit }: { food: Food; meal: Meal; date: string; onDone: () => void; onEdit: () => void }) {
  const units = [...food.servings, { label: 'gram', grams: 1 }]
  const [unit, setUnit] = useState(0)
  const [qty, setQty] = useState(food.servings.length ? '1' : '100')
  const [meal, setMeal] = useState<Meal>(initialMeal)
  const [fav, setFav] = useState(food.favorite)
  const q = Number(qty.replace(',', '.')) || 0
  const grams = q * units[unit].grams
  const v = scale(food, grams)

  async function add() {
    if (grams <= 0) return
    const u = units[unit]
    await db.foodLogs.add({
      date, meal, foodId: food.id, name: food.name, grams,
      amountLabel: u.label === 'gram' ? `${q} g` : `${q} × ${u.label} (${Math.round(grams)} g)`,
      ...v, createdAt: Date.now(),
    })
    if (food.id) await db.foods.update(food.id, { uses: (food.uses ?? 0) + 1 })
    onDone()
  }
  async function toggleFav() {
    const f = fav ? 0 : 1
    setFav(f)
    if (food.id) await db.foods.update(food.id, { favorite: f })
  }

  return (
    <div className="stack">
      <div className="row">
        <div className="grow">
          <h2>{food.name}</h2>
          <div className="small muted">{food.brand ? food.brand + ' · ' : ''}per 100 g: {food.kcal} kkal · P {food.protein} · K {food.carbs} · L {food.fat}</div>
        </div>
        <button className="icon-btn" aria-label="Favorit" onClick={toggleFav} style={{ color: fav ? 'var(--warn)' : undefined }}><IconStar filled={!!fav} /></button>
        <button className="icon-btn" aria-label="Edit makanan" onClick={onEdit}><IconEdit /></button>
      </div>
      <div className="row">
        <input style={{ width: 100 }} type="number" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Jumlah" autoFocus />
        <select value={unit} onChange={(e) => { const i = Number(e.target.value); setUnit(i); setQty(units[i].label === 'gram' ? String(Math.round(grams) || 100) : '1') }} aria-label="Satuan">
          {units.map((u, i) => <option key={i} value={i}>{u.label === 'gram' ? 'gram' : `${u.label} (${u.grams} g)`}</option>)}
        </select>
      </div>
      <div className="seg">
        {MEALS.map((m) => <button key={m.id} className={meal === m.id ? 'on' : ''} onClick={() => setMeal(m.id)}>{m.label.replace('Makan ', '')}</button>)}
      </div>
      <div className="grid4 center">
        <div><div className="bold num">{v.kcal}</div><div className="tiny muted">kkal</div></div>
        <div><div className="bold num">{v.protein}</div><div className="tiny muted">protein</div></div>
        <div><div className="bold num">{v.carbs}</div><div className="tiny muted">karbo</div></div>
        <div><div className="bold num">{v.fat}</div><div className="tiny muted">lemak</div></div>
      </div>
      <button className="btn-primary" onClick={add} disabled={grams <= 0}>Tambah ke {MEALS.find((m) => m.id === meal)!.label.toLowerCase()}</button>
    </div>
  )
}
