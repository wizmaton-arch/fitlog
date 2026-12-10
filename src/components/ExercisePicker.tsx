import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { EQUIPMENT, imgUrl, label, loadExercises, MUSCLES, type Exercise } from '../lib/exercises'
import { exKey } from '../lib/workout'
import { IconPlus } from './Icons'

export interface PickedExercise { exerciseId?: string; name: string; timed: boolean }

const TIMED_HINT = /plank|hold|stretch|wall sit|hang/i

export function ExercisePicker({ onPick }: { onPick: (p: PickedExercise) => void }) {
  const [all, setAll] = useState<Exercise[]>([])
  const [q, setQ] = useState('')
  useEffect(() => { loadExercises().then(setAll) }, [])
  // Gerakan yang pernah dipakai ditampilkan paling atas.
  const recent = useLiveQuery(async () => {
    const ws = await db.workouts.orderBy('date').reverse().limit(30).toArray()
    const seen = new Map<string, PickedExercise>()
    for (const w of ws) for (const e of w.exercises) if (!seen.has(exKey(e))) seen.set(exKey(e), { exerciseId: e.exerciseId, name: e.name, timed: !!e.timed })
    return [...seen.values()]
  }, []) ?? []
  const results = useMemo(() => {
    const t = q.toLowerCase().trim()
    if (!t) return []
    return all.filter((e) => e.name.toLowerCase().includes(t) || e.pm.some((m) => (MUSCLES[m] ?? m).toLowerCase().includes(t))).slice(0, 40)
  }, [all, q])

  return (
    <div className="stack">
      <h2>Pilih gerakan</h2>
      <input autoFocus type="search" placeholder="Cari (bahasa Inggris, mis. squat, bench, push)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="list">
        {!q && recent.length > 0 && <div className="tiny muted">Pernah dipakai</div>}
        {!q && recent.map((r) => (
          <button key={r.exerciseId ?? r.name} className="list-item" onClick={() => onPick(r)}>{r.name}</button>
        ))}
        {results.map((e) => (
          <button key={e.id} className="list-item" onClick={() => onPick({ exerciseId: e.id, name: e.name, timed: TIMED_HINT.test(e.name) || e.cat === 'stretching' })}>
            {e.img[0] ? <img className="thumb" src={imgUrl(e.img[0])} alt="" loading="lazy" /> : <div className="thumb" />}
            <div className="grow">
              <div className="ellipsis">{e.name}</div>
              <div className="tiny muted">{e.pm.map((m) => label(MUSCLES, m)).join(', ')} · {label(EQUIPMENT, e.eq)}</div>
            </div>
          </button>
        ))}
      </div>
      {q.trim() && (
        <button onClick={() => onPick({ name: q.trim(), timed: false })}><IconPlus width={18} /> Pakai nama sendiri: "{q.trim()}"</button>
      )}
    </div>
  )
}
