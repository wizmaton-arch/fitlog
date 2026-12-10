import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, type Habit } from '../db'
import { today, addDays, fmtDuration } from '../lib/date'
import { useHabitGoals, useKV, useTargets } from '../lib/hooks'
import { MacroBar, Ring } from '../components/Ring'
import { IconMinus, IconPlus } from '../components/Icons'

export async function updateHabit(date: string, patch: Partial<Habit>) {
  const cur = await db.habits.get(date)
  await db.habits.put({ ...cur, ...patch, date })
}

export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

function NumberHabit({ label, value, unit, goal, step, onSave }: { label: string; value?: number; unit: string; goal: number; step: number; onSave: (v: number | undefined) => void }) {
  const [text, setText] = useState(value?.toString() ?? '')
  useEffect(() => { setText(value?.toString() ?? '') }, [value])
  const commit = () => {
    const v = text.trim() === '' ? undefined : Number(text.replace(',', '.'))
    if (v === undefined || (!Number.isNaN(v) && v >= 0)) onSave(v)
  }
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row between small"><span>{label}</span><span className="muted">target {goal.toLocaleString('id-ID')} {unit}</span></div>
      <input
        type="number" inputMode="decimal" step={step} min={0} value={text} placeholder="0"
        onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <div className="bar"><span style={{ width: Math.min(100, ((value ?? 0) / goal) * 100) + '%' }} /></div>
    </div>
  )
}

export default function Dashboard() {
  const date = today()
  const { profile, targets, loading } = useTargets()
  const goals = useHabitGoals()
  const now = useNow()
  const logs = useLiveQuery(() => db.foodLogs.where('date').equals(date).toArray(), [date]) ?? []
  const habit = useLiveQuery(() => db.habits.get(date), [date])
  const todayWeight = useLiveQuery(() => db.weights.get(date), [date])
  const activeFast = useLiveQuery(() => db.fasts.orderBy('start').last(), [])
  const weekWorkouts = useLiveQuery(() => db.workouts.where('date').between(addDays(date, -6), date, true, true).count(), [date])
  const lastBackup = useKV<number>('lastBackup')
  const hasData = useLiveQuery(async () => (await db.foodLogs.count()) + (await db.weights.count()) > 0, [])
  const [weightText, setWeightText] = useState('')

  const eaten = logs.reduce((s, l) => ({ kcal: s.kcal + l.kcal, protein: s.protein + l.protein, carbs: s.carbs + l.carbs, fat: s.fat + l.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 })
  const remaining = targets ? targets.kcal - Math.round(eaten.kcal) : null
  const fasting = activeFast && !activeFast.end ? activeFast : null
  const backupStale = hasData && (!lastBackup || Date.now() - lastBackup > 7 * 86400000)

  async function saveWeight() {
    const kg = Number(weightText.replace(',', '.'))
    if (!kg || kg < 20 || kg > 400) return
    await db.weights.put({ date, kg })
    setWeightText('')
  }

  return (
    <>
      <TopBar title="FitLog" />
      <main>
        {!loading && (!profile || !targets) && (
          <div className="banner">
            <b>Selamat datang!</b> {!profile ? 'Lengkapi profil di Pengaturan' : 'Catat berat badan Anda'} agar target kalori harian bisa dihitung.{' '}
            {!profile && <Link to="/pengaturan">Buka Pengaturan →</Link>}
          </div>
        )}
        {backupStale && (
          <div className="banner warn">
            {lastBackup ? 'Sudah lebih dari 7 hari sejak backup terakhir.' : 'Anda belum pernah membuat backup.'} Data hanya tersimpan di HP ini.{' '}
            <Link to="/pengaturan#backup">Backup sekarang →</Link>
          </div>
        )}

        <section className="card">
          <div className="card-head"><h2>Kalori hari ini</h2><Link to="/makan" className="small">Catat makan →</Link></div>
          <div className="row" style={{ gap: 16, alignItems: 'center' }}>
            <Ring value={eaten.kcal} max={targets?.kcal ?? 0}>
              {remaining !== null ? (
                <>
                  <span className={'big' + (remaining < 0 ? ' danger' : '')}>{Math.abs(remaining).toLocaleString('id-ID')}</span>
                  <span className="tiny muted">{remaining < 0 ? 'kkal lebih' : 'kkal tersisa'}</span>
                </>
              ) : (
                <><span className="big">{Math.round(eaten.kcal)}</span><span className="tiny muted">kkal</span></>
              )}
            </Ring>
            <div className="stack grow" style={{ gap: 10 }}>
              <div className="small"><span className="muted">Masuk</span> <b className="num">{Math.round(eaten.kcal).toLocaleString('id-ID')}</b>{targets && <span className="muted"> / {targets.kcal.toLocaleString('id-ID')} kkal</span>}</div>
              <MacroBar label="Protein" value={eaten.protein} max={targets?.protein} color="var(--protein)" />
              <MacroBar label="Karbo" value={eaten.carbs} max={targets?.carbs} color="var(--carbs)" />
              <MacroBar label="Lemak" value={eaten.fat} max={targets?.fat} color="var(--fat)" />
            </div>
          </div>
          {fasting && (
            <Link to="/makan" className="row small" style={{ marginTop: 10, color: 'inherit' }}>
              <span className="chip">Puasa</span>
              <span className="num">{fmtDuration(now - fasting.start)} / {fasting.targetHours}j</span>
              <span className="grow"><span className="bar" style={{ display: 'block' }}><span style={{ width: Math.min(100, ((now - fasting.start) / (fasting.targetHours * 3600000)) * 100) + '%' }} /></span></span>
            </Link>
          )}
        </section>

        <section className="card stack" style={{ gap: 12 }}>
          <h2>Kebiasaan hari ini</h2>
          <div className="stack" style={{ gap: 4 }}>
            <div className="row between small"><span>Air minum</span><span className="muted">target {(goals.waterMl / 1000).toLocaleString('id-ID')} L</span></div>
            <div className="row">
              <button aria-label="Kurangi 250 ml" onClick={() => updateHabit(date, { waterMl: Math.max(0, (habit?.waterMl ?? 0) - 250) })}><IconMinus width={18} /></button>
              <div className="grow center">
                <div className="bold num">{((habit?.waterMl ?? 0) / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} L</div>
                <div className="bar"><span style={{ width: Math.min(100, ((habit?.waterMl ?? 0) / goals.waterMl) * 100) + '%', background: 'var(--water)' }} /></div>
              </div>
              <button className="btn-primary" onClick={() => updateHabit(date, { waterMl: (habit?.waterMl ?? 0) + 250 })}><IconPlus width={18} /> 250 ml</button>
            </div>
          </div>
          <div className="grid2">
            <NumberHabit label="Langkah" value={habit?.steps} unit="" goal={goals.steps} step={100} onSave={(v) => updateHabit(date, { steps: v })} />
            <NumberHabit label="Tidur (jam)" value={habit?.sleepHours} unit="jam" goal={goals.sleepHours} step={0.5} onSave={(v) => updateHabit(date, { sleepHours: v })} />
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Berat badan</h2><Link to="/progres" className="small">Lihat tren →</Link></div>
          {todayWeight ? (
            <div className="row between"><span>Hari ini: <b className="num">{todayWeight.kg.toLocaleString('id-ID')} kg</b></span><span className="muted small">sudah dicatat ✓</span></div>
          ) : (
            <div className="row">
              <input type="number" inputMode="decimal" step="0.1" placeholder="Berat pagi ini (kg)" value={weightText} onChange={(e) => setWeightText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveWeight()} />
              <button className="btn-primary" onClick={saveWeight}>Simpan</button>
            </div>
          )}
          <p className="small muted">Latihan 7 hari terakhir: <b>{weekWorkouts ?? 0}</b> sesi · <Link to="/latihan">Catat latihan</Link></p>
        </section>
      </main>
    </>
  )
}
