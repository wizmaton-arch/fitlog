import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, DEFAULT_GEMINI_MODEL, DEFAULT_HABIT_GOALS, RETIRED_GEMINI_MODELS, setKV, type GeminiSettings, type HabitGoals, type PinSettings, type Profile } from '../db'
import { ACTIVITY_LEVELS, computeTargets, RATES } from '../lib/nutrition'
import { hashPin, randomSalt } from '../lib/crypto'
import { exportBackup, importBackup } from '../lib/backup'
import { testGemini } from '../lib/gemini'
import { useKV, useLatestWeight } from '../lib/hooks'
import { imgUrl, loadExercises } from '../lib/exercises'
import { today } from '../lib/date'

const num = (s: string) => Number(String(s).replace(',', '.'))

function ProfileSection() {
  const saved = useKV<Profile>('profile')
  const latest = useLatestWeight()
  const [p, setP] = useState<Record<string, string>>({})
  const [manual, setManual] = useState(false)
  const [m, setM] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const [msg, setMsg] = useState('')
  const loaded = saved !== undefined || latest !== undefined

  useEffect(() => {
    if (!saved) return
    setP({ sex: saved.sex, birthYear: String(saved.birthYear), heightCm: String(saved.heightCm), goalWeight: String(saved.goalWeight), activity: String(saved.activity), ratePerWeek: String(saved.ratePerWeek) })
    if (saved.manual) {
      setManual(true)
      setM({ kcal: String(saved.manual.kcal), protein: String(saved.manual.protein), carbs: String(saved.manual.carbs), fat: String(saved.manual.fat) })
    }
  }, [saved])

  const draft: Profile | null = p.birthYear && p.heightCm && p.goalWeight ? {
    sex: (p.sex as Profile['sex']) || 'pria', birthYear: num(p.birthYear), heightCm: num(p.heightCm), goalWeight: num(p.goalWeight),
    activity: num(p.activity || '1.2'), ratePerWeek: num(p.ratePerWeek || '0.5'),
    manual: manual && num(m.kcal) ? { kcal: num(m.kcal), protein: num(m.protein), carbs: num(m.carbs), fat: num(m.fat) } : undefined,
  } : null
  const weightForCalc = latest ?? (p.currentWeight ? num(p.currentWeight) : undefined)
  const preview = draft && weightForCalc ? computeTargets({ ...draft, manual: undefined }, weightForCalc) : null

  async function save() {
    if (!draft) return setMsg('Lengkapi tahun lahir, tinggi, dan berat target.')
    if (!latest) {
      const w = num(p.currentWeight ?? '')
      if (!w) return setMsg('Isi berat badan sekarang.')
      await db.weights.put({ date: today(), kg: w })
    }
    await setKV('profile', draft)
    setMsg('Tersimpan ✓')
    setTimeout(() => setMsg(''), 2000)
  }

  if (!loaded && saved === undefined) {/* tetap tampilkan form kosong */}
  const field = (k: string) => ({ value: p[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value }) })
  return (
    <section className="card stack">
      <h2>Profil & target</h2>
      <div className="grid2">
        <label className="field">Jenis kelamin<select {...field('sex')}><option value="pria">Pria</option><option value="wanita">Wanita</option></select></label>
        <label className="field">Tahun lahir<input type="number" inputMode="numeric" placeholder="1990" {...field('birthYear')} /></label>
        <label className="field">Tinggi (cm)<input type="number" inputMode="decimal" {...field('heightCm')} /></label>
        {latest ? <label className="field">Berat sekarang<input disabled value={`${latest} kg`} /></label>
          : <label className="field">Berat sekarang (kg)<input type="number" inputMode="decimal" {...field('currentWeight')} /></label>}
        <label className="field">Berat target (kg)<input type="number" inputMode="decimal" {...field('goalWeight')} /></label>
        <label className="field">Target turun / minggu<select {...field('ratePerWeek')} value={p.ratePerWeek || '0.5'}>{RATES.map((r) => <option key={r} value={r}>{r.toLocaleString('id-ID')} kg</option>)}</select></label>
      </div>
      <label className="field">Aktivitas harian<select {...field('activity')} value={p.activity || '1.2'}>{ACTIVITY_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></label>
      {preview && (
        <div className="banner small">
          BMR {preview.bmr.toLocaleString('id-ID')} kkal · TDEE (pembakaran harian) {preview.tdee.toLocaleString('id-ID')} kkal<br />
          Target otomatis: <b>{preview.kcal.toLocaleString('id-ID')} kkal</b> · protein {preview.protein} g · karbo {preview.carbs} g · lemak {preview.fat} g
          {preview.floored && <><br /><span className="warn">Target dibatasi ke batas aman minimum. Pertimbangkan laju turun yang lebih pelan.</span></>}
        </div>
      )}
      <label className="check small"><input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} /> Atur target kalori & makro sendiri</label>
      {manual && (
        <div className="grid4">
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <label key={k} className="field tiny">{({ kcal: 'kkal', protein: 'protein', carbs: 'karbo', fat: 'lemak' })[k]}
              <input type="number" inputMode="decimal" value={m[k]} placeholder={preview ? String(preview[k]) : ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} />
            </label>
          ))}
        </div>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>Rumus Mifflin-St Jeor. Defisit = target turun × 7.700 kkal / 7 hari. Protein 1,8 g/kg berat target, lemak 27% kalori. Target diperbarui otomatis saat berat berubah.</p>
      <div className="row"><button className="btn-primary grow" onClick={save}>Simpan profil</button>{msg && <span className="small">{msg}</span>}</div>
    </section>
  )
}

function HabitGoalsSection() {
  const saved = useKV<HabitGoals>('habitGoals')
  const g = { ...DEFAULT_HABIT_GOALS, ...saved }
  const upd = (k: keyof HabitGoals, v: string) => num(v) > 0 && setKV('habitGoals', { ...g, [k]: num(v) })
  return (
    <section className="card stack">
      <h2>Target kebiasaan</h2>
      <div className="grid3">
        <label className="field">Air (ml)<input type="number" inputMode="numeric" defaultValue={g.waterMl} key={'w' + g.waterMl} onBlur={(e) => upd('waterMl', e.target.value)} /></label>
        <label className="field">Langkah<input type="number" inputMode="numeric" defaultValue={g.steps} key={'s' + g.steps} onBlur={(e) => upd('steps', e.target.value)} /></label>
        <label className="field">Tidur (jam)<input type="number" inputMode="decimal" defaultValue={g.sleepHours} key={'h' + g.sleepHours} onBlur={(e) => upd('sleepHours', e.target.value)} /></label>
      </div>
    </section>
  )
}

function GeminiSection() {
  const saved = useKV<GeminiSettings>('gemini')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(DEFAULT_GEMINI_MODEL)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (saved) { setKey(saved.key); setModel(!saved.model || RETIRED_GEMINI_MODELS.includes(saved.model) ? DEFAULT_GEMINI_MODEL : saved.model) } }, [saved])
  async function save() {
    await setKV('gemini', { key: key.trim(), model: model.trim() || DEFAULT_GEMINI_MODEL })
    setMsg('Menguji koneksi…')
    try {
      await testGemini()
      setMsg('Tersimpan & berhasil terhubung ✓')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }
  return (
    <section className="card stack">
      <h2>AI Gemini (foto makanan & terjemahan)</h2>
      <p className="small muted" style={{ margin: 0 }}>Buat API key gratis di <b>aistudio.google.com/apikey</b> (login akun Google → Create API key), lalu tempel di sini. Key hanya disimpan di HP ini.</p>
      <label className="field">API key<input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" /></label>
      <label className="field">Model<input value={model} onChange={(e) => setModel(e.target.value)} /></label>
      <div className="row">
        <button className="btn-primary grow" onClick={save} disabled={!key.trim()}>Simpan & uji</button>
        {saved?.key && <button className="btn-danger" onClick={() => { setKV('gemini', null); setKey(''); setMsg('Key dihapus') }}>Hapus key</button>}
      </div>
      {msg && <div className="small">{msg}</div>}
      <p className="tiny muted" style={{ margin: 0 }}>Privasi: di tier gratis, Google dapat memakai foto/teks yang dikirim untuk meningkatkan layanannya. Data lain (berat, log, dll.) tidak pernah dikirim. Jika model default tidak tersedia, ganti dengan model Gemini "flash" terbaru yang tercantum di AI Studio.</p>
    </section>
  )
}

function PinSection() {
  const pin = useKV<PinSettings | null>('pin')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [msg, setMsg] = useState('')
  async function setPin() {
    if (!/^\d{4,8}$/.test(a)) return setMsg('PIN harus 4–8 angka.')
    if (a !== b) return setMsg('Konfirmasi PIN tidak sama.')
    const salt = randomSalt()
    await setKV('pin', { salt, hash: await hashPin(a, salt) })
    setA(''); setB(''); setMsg('PIN aktif ✓')
  }
  return (
    <section className="card stack">
      <h2>Kunci PIN</h2>
      <p className="small muted" style={{ margin: 0 }}>App meminta PIN saat dibuka dan setelah 2 menit di latar belakang. Ini penghalang ringan bila HP dipinjam orang. Kunci layar HP tetap perlindungan utama.</p>
      {pin ? (
        <button className="btn-danger" onClick={() => { setKV('pin', null); setMsg('PIN dimatikan') }}>Matikan PIN</button>
      ) : (
        <div className="grid2">
          <input type="password" inputMode="numeric" placeholder="PIN baru" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} />
          <input type="password" inputMode="numeric" placeholder="Ulangi PIN" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} />
          <button className="btn-primary" style={{ gridColumn: 'span 2' }} onClick={setPin}>Aktifkan PIN</button>
        </div>
      )}
      {msg && <div className="small">{msg}</div>}
    </section>
  )
}

function BackupSection() {
  const last = useKV<number>('lastBackup')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [ipw, setIpw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted) }, [])

  async function doExport() {
    if (pw.length < 8) return setMsg('Password minimal 8 karakter.')
    if (pw !== pw2) return setMsg('Konfirmasi password tidak sama.')
    setBusy(true)
    try {
      await exportBackup(pw)
      setMsg('Backup diunduh ✓ Simpan file-nya di Google Drive atau tempat aman. Jangan lupa password-nya: tanpa password, backup tidak bisa dibuka.')
      setPw(''); setPw2('')
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  async function doImport() {
    if (!file) return
    if (!confirm('Pulihkan backup? SEMUA data di HP ini akan diganti dengan isi backup.')) return
    setBusy(true)
    try {
      await importBackup(file, ipw)
      setMsg('Backup berhasil dipulihkan ✓')
      setIpw(''); setFile(null)
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <section className="card stack" id="backup">
      <h2>Backup (terenkripsi)</h2>
      <p className="small muted" style={{ margin: 0 }}>
        Data hanya ada di HP ini. Backup terakhir: <b>{last ? new Date(last).toLocaleString('id-ID') : 'belum pernah'}</b>.
        {persisted === false && <> Penyimpanan belum "persisten". Install app ke layar utama agar data lebih aman dari pembersihan otomatis browser.</>}
      </p>
      <div className="grid2">
        <input type="password" placeholder="Password backup" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        <input type="password" placeholder="Ulangi password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
      </div>
      <button className="btn-primary" onClick={doExport} disabled={busy}>Unduh backup</button>
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
      <label className="field">Pulihkan dari file backup<input type="file" accept=".fitlog,application/octet-stream,application/json" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {file && (
        <div className="row">
          <input type="password" placeholder="Password backup" value={ipw} onChange={(e) => setIpw(e.target.value)} />
          <button onClick={doImport} disabled={busy || !ipw}>Pulihkan</button>
        </div>
      )}
      {msg && <div className="small">{msg}</div>}
    </section>
  )
}

function OfflineImagesSection() {
  const [progress, setProgress] = useState<string>('')
  async function downloadAll() {
    const all = await loadExercises()
    const files = all.flatMap((e) => e.img)
    let done = 0
    const queue = [...files]
    const worker = async () => {
      while (queue.length) {
        const f = queue.shift()!
        try { await fetch(imgUrl(f)) } catch { /* abaikan */ }
        done++
        if (done % 20 === 0 || done === files.length) setProgress(`${done} / ${files.length}`)
      }
    }
    setProgress(`0 / ${files.length}`)
    await Promise.all(Array.from({ length: 6 }, worker))
    setProgress(`Selesai: ${files.length} gambar tersimpan untuk offline ✓`)
  }
  return (
    <section className="card stack">
      <h2>Gambar gerakan offline</h2>
      <p className="small muted" style={{ margin: 0 }}>Gambar otomatis tersimpan saat dibuka. Untuk menyimpan semuanya sekaligus (±17 MB), tekan tombol di bawah saat terhubung Wi-Fi.</p>
      <button onClick={downloadAll} disabled={!!progress && !progress.startsWith('Selesai')}>Unduh semua gambar</button>
      {progress && <div className="small">{progress}</div>}
    </section>
  )
}

function DangerSection() {
  async function wipe() {
    const t = prompt('Ketik HAPUS untuk menghapus SEMUA data di HP ini (tidak bisa dibatalkan).')
    if (t !== 'HAPUS') return
    await db.delete()
    location.reload()
  }
  return (
    <section className="card stack">
      <h2>Zona berbahaya</h2>
      <button className="btn-danger" onClick={wipe}>Hapus semua data</button>
    </section>
  )
}

export default function Settings() {
  const foodCount = useLiveQuery(() => db.foods.count(), [])
  useEffect(() => {
    if (location.hash.endsWith('#backup')) document.getElementById('backup')?.scrollIntoView()
  }, [])
  return (
    <>
      <TopBar back title="Pengaturan" right={<span />} />
      <main>
        <ProfileSection />
        <HabitGoalsSection />
        <section className="card row between">
          <div><h2>Database makanan</h2><div className="small muted">{foodCount ?? '…'} makanan · tambah, edit, hapus</div></div>
          <Link className="btn" to="/database-makanan">Kelola</Link>
        </section>
        <GeminiSection />
        <BackupSection />
        <PinSection />
        <OfflineImagesSection />
        <DangerSection />
        <p className="tiny muted center">
          FitLog: app pribadi, semua data di perangkat ini.<br />
          Data gerakan: free-exercise-db (domain publik). Data makanan awal: perkiraan berdasarkan TKPI. Produk kemasan: Open Food Facts (ODbL).
        </p>
      </main>
    </>
  )
}
