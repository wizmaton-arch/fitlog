import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db } from '../db'
import { fmtDate } from '../lib/date'
import { translateInstructions } from '../lib/gemini'
import { useKV } from '../lib/hooks'
import { CATEGORIES, EQUIPMENT, FORCE, imgUrl, label, LEVELS, loadExercises, MECH, MUSCLES, type Exercise } from '../lib/exercises'
import { historyFor, personalRecords, summarizeSets } from '../lib/workout'

function Animated({ frames, alt }: { frames: string[]; alt: string }) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(true)
  useEffect(() => {
    if (!playing || frames.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % frames.length), 900)
    return () => clearInterval(t)
  }, [playing, frames.length])
  if (!frames.length) return <div className="ex-anim center muted" style={{ display: 'grid', placeItems: 'center' }}>Tidak ada gambar</div>
  return (
    <div style={{ position: 'relative' }} onClick={() => setPlaying(!playing)}>
      {frames.map((f, j) => (
        <img key={f} src={imgUrl(f)} alt={alt} className="ex-anim" style={j === i ? undefined : { position: 'absolute', inset: 0, opacity: 0 }} />
      ))}
      <span className="chip" style={{ position: 'absolute', right: 8, bottom: 8 }}>{playing ? 'Ketuk untuk jeda' : `Posisi ${i + 1} · ketuk untuk putar`}</span>
    </div>
  )
}

export default function ExerciseDetail() {
  const { id = '' } = useParams()
  const [ex, setEx] = useState<Exercise | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [showOriginal, setShowOriginal] = useState(false)
  const translation = useLiveQuery(() => db.translations.get(id), [id])
  const gemini = useKV<{ key: string }>('gemini')
  const workouts = useLiveQuery(() => db.workouts.toArray(), []) ?? []

  useEffect(() => { loadExercises().then((all) => setEx(all.find((e) => e.id === id) ?? null)) }, [id])
  if (ex === undefined) return null
  if (ex === null) return <><TopBar back title="Gerakan" /><main><p>Gerakan tidak ditemukan.</p></main></>

  const hist = historyFor(workouts, ex.id)
  const pr = personalRecords(hist)
  const steps = translation && !showOriginal ? translation.instructions : ex.ins

  async function translate() {
    if (!ex) return
    setBusy(true)
    setErr('')
    try {
      const out = await translateInstructions(ex.name, ex.ins)
      await db.translations.put({ id: ex.id, instructions: out })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar back title={ex.name} right={<span />} />
      <main>
        <Animated frames={ex.img} alt={ex.name} />
        <section className="card stack" style={{ gap: 6 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            {ex.pm.map((m) => <span key={m} className="chip">{label(MUSCLES, m)}</span>)}
            {ex.sm.map((m) => <span key={m} className="chip off">{label(MUSCLES, m)}</span>)}
          </div>
          <div className="grid2 small">
            <div><span className="muted">Alat:</span> {label(EQUIPMENT, ex.eq)}</div>
            <div><span className="muted">Level:</span> {label(LEVELS, ex.lvl)}</div>
            <div><span className="muted">Jenis:</span> {label(CATEGORIES, ex.cat)}</div>
            <div><span className="muted">Gaya:</span> {label(FORCE, ex.force)}</div>
            <div style={{ gridColumn: 'span 2' }}><span className="muted">Mekanika:</span> {label(MECH, ex.mech)}</div>
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>Otot utama berwarna; otot pendukung abu-abu.</p>
        </section>

        <section className="card stack">
          <div className="row between">
            <h2>Cara melakukan</h2>
            {translation && <button className="btn-sm btn-ghost" onClick={() => setShowOriginal(!showOriginal)}>{showOriginal ? 'Bahasa Indonesia' : 'Teks asli (EN)'}</button>}
          </div>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">
            {steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          {!translation && (gemini?.key
            ? <button onClick={translate} disabled={busy}>{busy ? 'Menerjemahkan…' : 'Terjemahkan ke Bahasa Indonesia (Gemini)'}</button>
            : <p className="tiny muted">Isi API key Gemini di Pengaturan untuk menerjemahkan instruksi ke Bahasa Indonesia.</p>)}
          {err && <div className="error">{err}</div>}
        </section>

        <section className="card stack">
          <h2>Riwayat Anda</h2>
          {hist.length === 0 ? <p className="small muted">Belum pernah dicatat. <Link to="/latihan/baru">Catat latihan</Link></p> : (
            <>
              <div className="grid3 center">
                <div><div className="bold num">{pr.maxWeight || '-'}</div><div className="tiny muted">beban maks (kg)</div></div>
                <div><div className="bold num">{pr.best1rm || '-'}</div><div className="tiny muted">est. 1RM (kg)</div></div>
                <div><div className="bold num">{pr.maxReps || pr.maxSeconds || '-'}</div><div className="tiny muted">{pr.maxReps ? 'reps maks' : 'detik maks'}</div></div>
              </div>
              <div className="list">
                {hist.slice(0, 8).map((h, i) => (
                  <Link key={i} to={`/latihan/${h.workoutId}`} className="list-item small" style={{ color: 'inherit' }}>
                    <span className="muted" style={{ width: 70 }}>{fmtDate(h.date, { day: 'numeric', month: 'short' })}</span>
                    <span className="grow num">{summarizeSets(h.ex)}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>
      </main>
    </>
  )
}
