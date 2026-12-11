import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, type Food } from '../db'
import { Sheet } from '../components/Sheet'
import { FoodForm, type FoodDraft } from '../components/FoodForm'
import { IconPlus, IconTrash } from '../components/Icons'

const SOURCE: Record<Food['source'], string> = { tkpi: 'bawaan', custom: 'buatan saya', off: 'kemasan', ai: 'dari AI' }

export default function FoodDatabase() {
  const foods = useLiveQuery(() => db.foods.orderBy('name').toArray(), []) ?? []
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'mine'>('all')
  const [editing, setEditing] = useState<FoodDraft | null>(null)
  const list = useMemo(() => foods.filter((f) => (filter === 'all' || f.source !== 'tkpi') && f.name.toLowerCase().includes(q.toLowerCase())), [foods, q, filter])

  async function remove(f: Food) {
    if (confirm(`Hapus "${f.name}" dari database? Log makan yang sudah ada tidak terpengaruh.`)) await db.foods.delete(f.id!)
  }
  return (
    <>
      <TopBar back title="Database makanan" right={<span />} />
      <main>
        <div className="row">
          <button className="btn-primary grow" onClick={() => setEditing({})}><IconPlus width={18} /> Tambah satu</button>
          <Link className="btn grow" to="/database-makanan/tambah-banyak"><IconPlus width={18} /> Tambah banyak / impor</Link>
        </div>
        <input type="search" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">
          <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Semua</button>
          <button className={filter === 'mine' ? 'on' : ''} onClick={() => setFilter('mine')}>Tambahan saya</button>
        </div>
        <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <div className="list">
            {list.map((f) => (
              <div key={f.id} className="list-item">
                <button className="grow btn-ghost" style={{ justifyContent: 'flex-start', textAlign: 'left', padding: 0, minHeight: 0 }} onClick={() => setEditing(f)}>
                  <div style={{ minWidth: 0 }}>
                    <div className="ellipsis">{f.name}</div>
                    <div className="tiny muted">{f.kcal} kkal · P {f.protein} · K {f.carbs} · L {f.fat} /100 g · {SOURCE[f.source]}</div>
                  </div>
                </button>
                <button className="icon-btn" aria-label="Hapus" onClick={() => remove(f)}><IconTrash /></button>
              </div>
            ))}
            {list.length === 0 && <p className="muted small">Kosong.</p>}
          </div>
        </section>
        <p className="tiny muted">Nilai bawaan adalah perkiraan per 100 g. Edit bila Anda punya data yang lebih akurat.</p>
      </main>
      <Sheet open={!!editing} onClose={() => setEditing(null)}>
        {editing && <FoodForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
