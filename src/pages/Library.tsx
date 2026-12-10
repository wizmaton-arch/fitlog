import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { TopBar } from '../App'
import { CATEGORIES, EQUIPMENT, imgUrl, label, LEVELS, loadExercises, MUSCLES, type Exercise } from '../lib/exercises'

const PAGE = 40

export default function Library() {
  const [all, setAll] = useState<Exercise[] | null>(null)
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const muscle = params.get('m') ?? ''
  const equip = params.get('e') ?? ''
  const cat = params.get('c') ?? ''
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => { loadExercises().then(setAll) }, [])
  useEffect(() => { setLimit(PAGE) }, [q, muscle, equip, cat])

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const results = useMemo(() => {
    if (!all) return []
    const t = q.toLowerCase().trim()
    return all.filter((e) =>
      (!t || e.name.toLowerCase().includes(t)) &&
      (!muscle || e.pm.includes(muscle)) &&
      (!equip || e.eq === equip) &&
      (!cat || e.cat === cat))
  }, [all, q, muscle, equip, cat])

  return (
    <>
      <TopBar title="Library gerakan" />
      <main>
        <input type="search" placeholder="Cari gerakan (mis. squat, curl, plank)" value={q} onChange={(e) => set('q', e.target.value)} />
        <div className="grid3">
          <select value={muscle} onChange={(e) => set('m', e.target.value)} aria-label="Otot">
            <option value="">Semua otot</option>
            {Object.entries(MUSCLES).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={equip} onChange={(e) => set('e', e.target.value)} aria-label="Alat">
            <option value="">Semua alat</option>
            {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={cat} onChange={(e) => set('c', e.target.value)} aria-label="Kategori">
            <option value="">Semua jenis</option>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {all && <div className="small muted">{results.length} gerakan</div>}
        <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <div className="list">
            {!all && <p className="muted">Memuat…</p>}
            {results.slice(0, limit).map((e) => (
              <Link key={e.id} to={`/gerakan/${e.id}`} className="list-item" style={{ color: 'inherit' }}>
                {e.img[0] ? <img className="thumb" src={imgUrl(e.img[0])} alt="" loading="lazy" /> : <div className="thumb" />}
                <div className="grow">
                  <div className="ellipsis">{e.name}</div>
                  <div className="tiny muted ellipsis">{e.pm.map((m) => label(MUSCLES, m)).join(', ')} · {label(EQUIPMENT, e.eq)} · {label(LEVELS, e.lvl)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
        {results.length > limit && <button onClick={() => setLimit(limit + PAGE)}>Tampilkan lebih banyak</button>}
        <p className="tiny muted center">Data gerakan: free-exercise-db (domain publik).</p>
      </main>
    </>
  )
}
