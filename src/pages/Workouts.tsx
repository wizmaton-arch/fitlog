import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db } from '../db'
import { fmtDate } from '../lib/date'
import { summarizeSets, volume } from '../lib/workout'
import { IconPlus } from '../components/Icons'

export default function Workouts() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('date').reverse().toArray(), []) ?? []
  return (
    <>
      <TopBar title="Latihan" />
      <main>
        <Link to="/latihan/baru" className="btn btn-primary"><IconPlus width={18} /> Catat latihan</Link>
        {workouts.length === 0 && <p className="muted center">Belum ada latihan tercatat.</p>}
        {workouts.map((w) => {
          const vol = volume(w)
          return (
            <Link key={w.id} to={`/latihan/${w.id}`} className="card" style={{ color: 'inherit' }}>
              <div className="row between">
                <h2 className="ellipsis">{w.title || 'Latihan'}</h2>
                <span className="small muted">{fmtDate(w.date)}</span>
              </div>
              <div className="tiny muted" style={{ margin: '2px 0 6px' }}>
                {w.exercises.length} gerakan{w.durationMin ? ` · ${w.durationMin} menit` : ''}{vol ? ` · volume ${Math.round(vol).toLocaleString('id-ID')} kg` : ''}
              </div>
              {w.exercises.slice(0, 5).map((e, i) => (
                <div key={i} className="row small" style={{ gap: 6 }}>
                  <span className="grow ellipsis">{e.name}</span>
                  <span className="muted num">{summarizeSets(e)}</span>
                </div>
              ))}
              {w.exercises.length > 5 && <div className="tiny muted">+{w.exercises.length - 5} lagi</div>}
            </Link>
          )
        })}
      </main>
    </>
  )
}
