import { useEffect, useRef, useState, type ReactNode } from 'react'
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type PinSettings } from './db'
import { hashPin } from './lib/crypto'
import { IconLeft, IconBook, IconChart, IconDumbbell, IconFood, IconGear, IconHome } from './components/Icons'
import Dashboard from './pages/Dashboard'
import FoodLogPage from './pages/FoodLog'
import AddFood from './pages/AddFood'
import Workouts from './pages/Workouts'
import WorkoutEditor from './pages/WorkoutEditor'
import Library from './pages/Library'
import ExerciseDetail from './pages/ExerciseDetail'
import Progress from './pages/Progress'
import Settings from './pages/Settings'
import FoodDatabase from './pages/FoodDatabase'
import BulkFoodAdd from './pages/BulkFoodAdd'

const LOCK_AFTER_MS = 2 * 60 * 1000

function Lock({ pin, onUnlock }: { pin: PinSettings; onUnlock: () => void }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const ok = (await hashPin(value, pin.salt)) === pin.hash
    setBusy(false)
    if (ok) onUnlock()
    else {
      setErr('PIN salah')
      setValue('')
    }
  }
  return (
    <form className="lock" onSubmit={submit}>
      <h1>FitLog terkunci</h1>
      <input
        type="password" inputMode="numeric" autoComplete="off" autoFocus
        value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} aria-label="PIN"
      />
      {err && <div className="error">{err}</div>}
      <button className="btn-primary" disabled={busy || value.length < 4}>{busy ? 'Memeriksa…' : 'Buka'}</button>
    </form>
  )
}

function PinGate({ children }: { children: ReactNode }) {
  const pin = useLiveQuery(async () => ({ v: (await db.kv.get('pin'))?.value as PinSettings | undefined }), [])
  const [unlocked, setUnlocked] = useState(false)
  const hiddenAt = useRef<number | null>(null)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now()
      else if (hiddenAt.current && Date.now() - hiddenAt.current > LOCK_AFTER_MS) setUnlocked(false)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  if (!pin) return null
  if (pin.v && !unlocked) return <Lock pin={pin.v} onUnlock={() => setUnlocked(true)} />
  return <>{children}</>
}

const TABS = [
  { to: '/', label: 'Beranda', icon: IconHome, end: true },
  { to: '/makan', label: 'Makan', icon: IconFood },
  { to: '/latihan', label: 'Latihan', icon: IconDumbbell },
  { to: '/gerakan', label: 'Gerakan', icon: IconBook },
  { to: '/progres', label: 'Progres', icon: IconChart },
]

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export function TopBar({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back && <button className="icon-btn" aria-label="Kembali" onClick={() => history.back()}><IconLeft /></button>}
      <h1 className="ellipsis">{title}</h1>
      {right ?? (
        <Link to="/pengaturan" className="icon-btn" aria-label="Pengaturan" style={{ display: 'inline-flex' }}>
          <IconGear width={22} height={22} />
        </Link>
      )}
    </header>
  )
}

export default function App() {
  return (
    <HashRouter>
      <PinGate>
        <ScrollTop />
        <div className="app">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/makan" element={<FoodLogPage />} />
            <Route path="/makan/tambah" element={<AddFood />} />
            <Route path="/latihan" element={<Workouts />} />
            <Route path="/latihan/baru" element={<WorkoutEditor />} />
            <Route path="/latihan/:id" element={<WorkoutEditor />} />
            <Route path="/gerakan" element={<Library />} />
            <Route path="/gerakan/:id" element={<ExerciseDetail />} />
            <Route path="/progres" element={<Progress />} />
            <Route path="/pengaturan" element={<Settings />} />
            <Route path="/database-makanan" element={<FoodDatabase />} />
            <Route path="/database-makanan/tambah-banyak" element={<BulkFoodAdd />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </div>
        <footer className="tabbar">
          <nav>
            {TABS.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </nav>
        </footer>
      </PinGate>
    </HashRouter>
  )
}
