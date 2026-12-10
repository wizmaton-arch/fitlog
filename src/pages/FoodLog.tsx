import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, MEALS, type FoodLog, type Meal } from '../db'
import { fmtDuration, fmtTime, today } from '../lib/date'
import { useKV, useTargets } from '../lib/hooks'
import { round1, scale } from '../lib/nutrition'
import { DateNav } from '../components/DateNav'
import { MacroBar } from '../components/Ring'
import { Sheet } from '../components/Sheet'
import { IconPlus, IconTrash } from '../components/Icons'
import { useNow } from './Dashboard'

const FAST_OPTIONS = [12, 14, 16, 18, 20, 24]

function toLocalInput(ts: number) {
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

function FastingCard() {
  const now = useNow(30000)
  const last = useLiveQuery(() => db.fasts.orderBy('start').last(), [])
  const target = useKV<number>('fastTarget') ?? 16
  const [startAt, setStartAt] = useState<string | null>(null)
  const active = last && !last.end ? last : null

  async function start() {
    const ts = startAt ? new Date(startAt).getTime() : Date.now()
    await db.fasts.add({ start: Math.min(ts, Date.now()), targetHours: target })
    setStartAt(null)
  }
  async function stop() {
    if (active?.id) await db.fasts.update(active.id, { end: Date.now() })
  }
  async function cancel() {
    if (active?.id && confirm('Batalkan puasa yang sedang berjalan?')) await db.fasts.delete(active.id)
  }

  if (active) {
    const elapsed = now - active.start
    const goalMs = active.targetHours * 3600000
    const done = elapsed >= goalMs
    return (
      <section className="card stack">
        <div className="row between"><h2>Sedang puasa</h2><span className="chip">{active.targetHours < 24 ? `${active.targetHours}:${24 - active.targetHours}` : "24 jam"}</span></div>
        <div className="row between">
          <span className="big">{fmtDuration(elapsed)}</span>
          <span className="small muted right">{done ? 'Target tercapai 🎉' : `sisa ${fmtDuration(goalMs - elapsed)}`}<br />mulai {fmtTime(active.start)} · buka {fmtTime(active.start + goalMs)}</span>
        </div>
        <div className="bar"><span style={{ width: Math.min(100, (elapsed / goalMs) * 100) + '%' }} /></div>
        <div className="row">
          <button className="btn-ghost btn-sm muted" onClick={cancel}>Batalkan</button>
          <button className="btn-primary grow" onClick={stop}>Akhiri puasa (mulai makan)</button>
        </div>
      </section>
    )
  }
  return (
    <section className="card stack">
      <div className="row between">
        <h2>Jendela puasa</h2>
        {last?.end && <span className="small muted">Jendela makan: {fmtDuration(now - last.end)}</span>}
      </div>
      {last?.end && <p className="small muted" style={{ margin: 0 }}>Puasa terakhir {fmtDuration(last.end - last.start)} (target {last.targetHours}j){last.end - last.start >= last.targetHours * 3600000 ? ' ✓' : ''}</p>}
      <div className="row">
        <select value={target} onChange={(e) => db.kv.put({ key: 'fastTarget', value: Number(e.target.value) })} aria-label="Target puasa" style={{ width: 96 }}>
          {FAST_OPTIONS.map((h) => <option key={h} value={h}>{h < 24 ? `${h}:${24 - h}` : "24 jam"}</option>)}
        </select>
        <button className="btn-primary grow" onClick={start}>Mulai puasa</button>
      </div>
      {startAt === null ? (
        <button className="btn-ghost btn-sm" onClick={() => setStartAt(toLocalInput(Date.now()))}>Mulai lebih awal (atur jam)…</button>
      ) : (
        <label className="field">Mulai sejak<input type="datetime-local" value={startAt} max={toLocalInput(Date.now())} onChange={(e) => setStartAt(e.target.value)} /></label>
      )}
    </section>
  )
}

function EditLog({ log, onClose }: { log: FoodLog; onClose: () => void }) {
  const food = useLiveQuery(() => (log.foodId ? db.foods.get(log.foodId) : undefined), [log.foodId])
  const [grams, setGrams] = useState(String(log.grams ?? ''))
  const [kcal, setKcal] = useState(String(log.kcal))
  const [p, setP] = useState(String(log.protein))
  const [c, setC] = useState(String(log.carbs))
  const [f, setF] = useState(String(log.fat))
  const [meal, setMeal] = useState<Meal>(log.meal)
  const byGrams = !!food && !!log.grams
  const num = (s: string) => Number(s.replace(',', '.')) || 0

  async function save() {
    if (byGrams) {
      const g = num(grams)
      await db.foodLogs.update(log.id!, { meal, grams: g, amountLabel: `${g} g`, ...scale(food!, g) })
    } else {
      await db.foodLogs.update(log.id!, { meal, kcal: Math.round(num(kcal)), protein: round1(num(p)), carbs: round1(num(c)), fat: round1(num(f)) })
    }
    onClose()
  }
  async function remove() {
    await db.foodLogs.delete(log.id!)
    onClose()
  }
  return (
    <div className="stack">
      <h2>{log.name}</h2>
      {byGrams ? (
        <label className="field">Jumlah (gram)<input type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} /></label>
      ) : (
        <div className="grid2">
          <label className="field">Kalori<input type="number" inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
          <label className="field">Protein (g)<input type="number" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
          <label className="field">Karbo (g)<input type="number" inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} /></label>
          <label className="field">Lemak (g)<input type="number" inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} /></label>
        </div>
      )}
      <div className="seg">
        {MEALS.map((m) => <button key={m.id} className={meal === m.id ? 'on' : ''} onClick={() => setMeal(m.id)}>{m.label.replace('Makan ', '')}</button>)}
      </div>
      <div className="row">
        <button className="btn-danger" onClick={remove}><IconTrash width={18} /> Hapus</button>
        <button className="btn-primary grow" onClick={save}>Simpan</button>
      </div>
    </div>
  )
}

export default function FoodLogPage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('d') ?? today()
  const setDate = (d: string) => setParams(d === today() ? {} : { d }, { replace: true })
  const logs = useLiveQuery(() => db.foodLogs.where('date').equals(date).sortBy('createdAt'), [date]) ?? []
  const { targets } = useTargets()
  const [editing, setEditing] = useState<FoodLog | null>(null)

  const total = logs.reduce((s, l) => ({ kcal: s.kcal + l.kcal, protein: s.protein + l.protein, carbs: s.carbs + l.carbs, fat: s.fat + l.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 })

  return (
    <>
      <TopBar title="Makan" />
      <main>
        <DateNav date={date} onChange={setDate} />
        <section className="card stack">
          <div className="row between">
            <span><span className="big">{Math.round(total.kcal).toLocaleString('id-ID')}</span> <span className="muted">{targets ? `/ ${targets.kcal.toLocaleString('id-ID')} kkal` : 'kkal'}</span></span>
            {targets && <span className={'small ' + (total.kcal > targets.kcal ? 'danger' : 'muted')}>{total.kcal > targets.kcal ? `lebih ${Math.round(total.kcal - targets.kcal)}` : `sisa ${Math.round(targets.kcal - total.kcal)}`}</span>}
          </div>
          <div className="stack">
            <MacroBar label="Protein" value={total.protein} max={targets?.protein} color="var(--protein)" />
            <MacroBar label="Karbo" value={total.carbs} max={targets?.carbs} color="var(--carbs)" />
            <MacroBar label="Lemak" value={total.fat} max={targets?.fat} color="var(--fat)" />
          </div>
        </section>

        {date === today() && <FastingCard />}

        {MEALS.map((m) => {
          const items = logs.filter((l) => l.meal === m.id)
          const kcal = items.reduce((s, l) => s + l.kcal, 0)
          return (
            <section className="card" key={m.id}>
              <div className="card-head">
                <h2>{m.label} <span className="small muted num">{kcal ? `${Math.round(kcal)} kkal` : ''}</span></h2>
                <Link className="btn btn-sm" to={`/makan/tambah?meal=${m.id}&d=${date}`}><IconPlus width={16} /> Tambah</Link>
              </div>
              {items.length > 0 && (
                <div className="list">
                  {items.map((l) => (
                    <button className="list-item" key={l.id} onClick={() => setEditing(l)}>
                      <div className="grow">
                        <div className="ellipsis">{l.name}</div>
                        <div className="tiny muted">{l.amountLabel ? l.amountLabel + ' · ' : ''}P {l.protein} · K {l.carbs} · L {l.fat}</div>
                      </div>
                      <span className="num bold">{l.kcal}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </main>
      <Sheet open={!!editing} onClose={() => setEditing(null)}>
        {editing && <EditLog log={editing} onClose={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
