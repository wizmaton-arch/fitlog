import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, type SetEntry, type Workout, type WorkoutExercise } from '../db'
import { fmtDate, today } from '../lib/date'
import { exKey, historyFor, personalRecords, summarizeSets } from '../lib/workout'
import { Sheet } from '../components/Sheet'
import { ExercisePicker } from '../components/ExercisePicker'
import { IconCopy, IconPlus, IconTrash } from '../components/Icons'

const emptyWorkout = (): Workout => ({ date: today(), title: '', exercises: [], createdAt: Date.now() })
const numOrUndef = (s: string) => {
  if (s.trim() === '') return undefined
  const v = Number(s.replace(',', '.'))
  return Number.isFinite(v) ? v : undefined
}

function SetInput({ value, onChange, placeholder }: { value?: number; onChange: (v?: number) => void; placeholder: string }) {
  const [t, setT] = useState(value?.toString() ?? '')
  useEffect(() => { if (numOrUndef(t) !== value) setT(value?.toString() ?? '') }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return <input type="number" inputMode="decimal" placeholder={placeholder} value={t} onChange={(e) => { setT(e.target.value); onChange(numOrUndef(e.target.value)) }} />
}

function ExerciseBlock({ ex, others, onChange, onRemove, onMove }: {
  ex: WorkoutExercise
  others: Workout[]
  onChange: (e: WorkoutExercise) => void
  onRemove: () => void
  onMove: (d: -1 | 1) => void
}) {
  const hist = historyFor(others, exKey(ex))
  const last = hist[0]
  const pr = personalRecords(hist)
  const setAt = (i: number, patch: Partial<SetEntry>) => onChange({ ...ex, sets: ex.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  return (
    <section className="card stack" style={{ gap: 8 }}>
      <div className="row">
        <div className="grow">
          <h3>{ex.exerciseId ? <Link to={`/gerakan/${ex.exerciseId}`}>{ex.name}</Link> : ex.name}</h3>
          {last && <div className="tiny muted">Terakhir ({fmtDate(last.date, { day: 'numeric', month: 'short' })}): {summarizeSets(last.ex)}</div>}
          {(pr.maxWeight > 0 || pr.maxSeconds > 0) && (
            <div className="tiny muted">PR: {ex.timed ? `${pr.maxSeconds} detik` : `${pr.maxWeight} kg${pr.best1rm ? ` · est. 1RM ${pr.best1rm} kg` : ''}`}</div>
          )}
        </div>
        <button className="icon-btn" aria-label="Naikkan" onClick={() => onMove(-1)}>↑</button>
        <button className="icon-btn" aria-label="Turunkan" onClick={() => onMove(1)}>↓</button>
        <button className="icon-btn" aria-label="Hapus gerakan" onClick={onRemove}><IconTrash /></button>
      </div>
      <div className="set-row tiny muted">
        <span>Set</span>
        <button className="btn-sm btn-ghost" style={{ minHeight: 0, padding: 0, fontSize: 'inherit', color: 'var(--accent)' }} onClick={() => onChange({ ...ex, timed: !ex.timed })}>
          {ex.timed ? 'Detik ⇄' : 'Repetisi ⇄'}
        </button>
        <span className="center">Beban (kg)</span>
        <span />
      </div>
      {ex.sets.map((s, i) => (
        <div className="set-row" key={i}>
          <span className="center muted">{i + 1}</span>
          {ex.timed
            ? <SetInput placeholder="detik" value={s.seconds} onChange={(v) => setAt(i, { seconds: v })} />
            : <SetInput placeholder="reps" value={s.reps} onChange={(v) => setAt(i, { reps: v })} />}
          <SetInput placeholder={ex.timed ? '-' : 'kg'} value={s.weight} onChange={(v) => setAt(i, { weight: v })} />
          <button className="icon-btn" aria-label="Hapus set" onClick={() => onChange({ ...ex, sets: ex.sets.filter((_, j) => j !== i) })}>×</button>
        </div>
      ))}
      <button className="btn-sm" onClick={() => onChange({ ...ex, sets: [...ex.sets, { ...(ex.sets[ex.sets.length - 1] ?? {}) }] })}>
        <IconPlus width={16} /> Tambah set
      </button>
    </section>
  )
}

export default function WorkoutEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const copyId = params.get('copy')
  const navigate = useNavigate()
  const [w, setW] = useState<Workout | null>(id ? null : emptyWorkout())
  const [picking, setPicking] = useState(false)
  const [err, setErr] = useState('')
  const others = useLiveQuery(() => db.workouts.toArray(), []) ?? []

  useEffect(() => {
    if (id) db.workouts.get(Number(id)).then((x) => setW(x ?? emptyWorkout()))
    else if (copyId) db.workouts.get(Number(copyId)).then((x) => x && setW({ ...emptyWorkout(), title: x.title, exercises: x.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s })) })) }))
  }, [id, copyId])

  if (!w) return null
  const otherWorkouts = others.filter((o) => o.id !== w.id)
  const setEx = (i: number, e: WorkoutExercise) => setW({ ...w, exercises: w.exercises.map((x, j) => (j === i ? e : x)) })

  async function save() {
    if (!w) return
    const exercises = w.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.reps || s.seconds || s.weight) }))
      .filter((e) => e.sets.length)
    if (!exercises.length) return setErr('Tambahkan minimal satu gerakan dengan set yang terisi.')
    await db.workouts.put({ ...w, exercises, title: w.title.trim() || 'Latihan' })
    navigate('/latihan', { replace: true })
  }
  async function remove() {
    if (w?.id && confirm('Hapus latihan ini?')) {
      await db.workouts.delete(w.id)
      navigate('/latihan', { replace: true })
    }
  }
  function move(i: number, d: -1 | 1) {
    const j = i + d
    if (!w || j < 0 || j >= w.exercises.length) return
    const ex = [...w.exercises]
    ;[ex[i], ex[j]] = [ex[j], ex[i]]
    setW({ ...w, exercises: ex })
  }

  return (
    <>
      <TopBar back title={w.id ? 'Edit latihan' : 'Catat latihan'} right={w.id ? <button className="icon-btn" aria-label="Ulangi latihan ini" title="Ulangi latihan ini" onClick={() => navigate(`/latihan/baru?copy=${w.id}`)}><IconCopy /></button> : <span />} />
      <main>
        <section className="card stack">
          <label className="field">Nama sesi<input value={w.title} placeholder="mis. Push day / Full body" onChange={(e) => setW({ ...w, title: e.target.value })} /></label>
          <div className="grid2">
            <label className="field">Tanggal<input type="date" value={w.date} max={today()} onChange={(e) => setW({ ...w, date: e.target.value })} /></label>
            <label className="field">Durasi (menit)<input type="number" inputMode="numeric" value={w.durationMin ?? ''} onChange={(e) => setW({ ...w, durationMin: numOrUndef(e.target.value) })} /></label>
          </div>
        </section>

        {w.exercises.map((e, i) => (
          <ExerciseBlock key={i} ex={e} others={otherWorkouts} onChange={(x) => setEx(i, x)} onMove={(d) => move(i, d)}
            onRemove={() => setW({ ...w, exercises: w.exercises.filter((_, j) => j !== i) })} />
        ))}
        <button onClick={() => setPicking(true)}><IconPlus width={18} /> Tambah gerakan</button>

        <label className="field">Catatan<textarea rows={2} value={w.notes ?? ''} onChange={(e) => setW({ ...w, notes: e.target.value })} /></label>
        {err && <div className="error">{err}</div>}
        <div className="row">
          {w.id && <button className="btn-danger" onClick={remove}><IconTrash width={18} /> Hapus</button>}
          <button className="btn-primary grow" onClick={save}>Simpan latihan</button>
        </div>
      </main>
      <Sheet open={picking} onClose={() => setPicking(false)}>
        <ExercisePicker onPick={(p) => {
          const prev = historyFor(otherWorkouts, exKey({ ...p, sets: [] }))[0]
          const sets = prev ? prev.ex.sets.map((s) => ({ ...s })) : [{}, {}, {}]
          setW({ ...w, exercises: [...w.exercises, { exerciseId: p.exerciseId, name: p.name, timed: prev?.ex.timed ?? p.timed, sets }] })
          setPicking(false)
        }} />
      </Sheet>
    </>
  )
}
