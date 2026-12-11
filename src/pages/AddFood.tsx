import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TopBar } from '../App'
import { db, MEALS, type Food, type Meal } from '../db'
import { today } from '../lib/date'
import { round1 } from '../lib/nutrition'
import { lookupBarcode, searchProducts, type OffSearchResult } from '../lib/off'
import { analyzeFoodPhoto, type AiFoodItem } from '../lib/gemini'
import { useKV } from '../lib/hooks'
import { Sheet } from '../components/Sheet'
import { FoodAmount } from '../components/FoodAmount'
import { FoodForm, type FoodDraft } from '../components/FoodForm'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { IconCamera, IconPlus, IconSearch, IconStar } from '../components/Icons'

type Tab = 'cari' | 'barcode' | 'foto' | 'cepat'
type SheetState = { mode: 'amount'; food: Food } | { mode: 'form'; draft: FoodDraft; thenAdd: boolean } | null

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function OnlineSearch({ q, onFound }: { q: string; onFound: (s: SheetState) => void }) {
  const [state, setState] = useState<{ q: string; busy: boolean; err: string; results: OffSearchResult[] } | null>(null)
  async function run() {
    setState({ q, busy: true, err: '', results: [] })
    try {
      setState({ q, busy: false, err: '', results: await searchProducts(q) })
    } catch (e) {
      setState({ q, busy: false, err: (e as Error).message, results: [] })
    }
  }
  async function pick(r: OffSearchResult) {
    const local = await db.foods.where('barcode').equals(r.code).first()
    if (local) return onFound({ mode: 'amount', food: local })
    onFound({ mode: 'form', thenAdd: true, draft: { name: r.name, brand: r.brand, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, barcode: r.code, source: 'off', servings: r.servingGrams ? [{ label: '1 sajian', grams: r.servingGrams }] : [] } })
  }
  if (!q.trim()) return null
  const current = state && state.q === q ? state : null
  return (
    <div className="stack">
      {!current && <button onClick={run}><IconSearch width={18} /> Cari "{q}" di produk kemasan (online)</button>}
      {current?.busy && <p className="small muted">Mencari di Open Food Facts…</p>}
      {current?.err && <div className="error">{current.err}</div>}
      {current && !current.busy && !current.err && (
        <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <div className="tiny muted" style={{ paddingTop: 8 }}>Produk kemasan (Open Food Facts), per 100 g</div>
          <div className="list">
            {current.results.map((r) => (
              <button key={r.code} className="list-item" onClick={() => pick(r)}>
                <div className="grow">
                  <div className="ellipsis">{r.name}</div>
                  <div className="tiny muted">{r.brand ? r.brand + ' · ' : ''}{r.kcal} kkal · P {r.protein} · K {r.carbs} · L {r.fat}</div>
                </div>
              </button>
            ))}
            {current.results.length === 0 && <p className="small muted">Tidak ada produk ditemukan.</p>}
          </div>
        </section>
      )}
    </div>
  )
}

function SearchTab({ onPick, onNew, onFound }: { onPick: (f: Food) => void; onNew: (name: string) => void; onFound: (s: SheetState) => void }) {
  const [q, setQ] = useState('')
  const foods = useLiveQuery(() => db.foods.toArray(), []) ?? []
  const results = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean)
    const list = terms.length ? foods.filter((f) => terms.every((t) => norm(f.name + ' ' + (f.brand ?? '')).includes(t))) : foods
    return [...list].sort((a, b) => b.favorite - a.favorite || (b.uses ?? 0) - (a.uses ?? 0) || a.name.localeCompare(b.name)).slice(0, terms.length ? 60 : 40)
  }, [foods, q])
  return (
    <div className="stack">
      <div className="row">
        <IconSearch width={20} className="muted" />
        <input autoFocus type="search" placeholder="Cari makanan… (mis. nasi, tempe)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        <div className="list">
          {!q && <div className="tiny muted" style={{ paddingTop: 8 }}>Favorit & paling sering dipakai</div>}
          {results.map((f) => (
            <button key={f.id} className="list-item" onClick={() => onPick(f)}>
              <div className="grow">
                <div className="ellipsis">{f.favorite ? <IconStar filled width={13} style={{ color: 'var(--warn)', verticalAlign: '-1px' }} /> : null} {f.name}</div>
                <div className="tiny muted">{f.brand ? f.brand + ' · ' : ''}{f.servings[0] ? `${f.servings[0].label} = ${Math.round((f.kcal * f.servings[0].grams) / 100)} kkal` : `${f.kcal} kkal / 100 g`}</div>
              </div>
              <span className="tiny muted">{f.source === 'custom' ? 'buatan' : f.source === 'off' ? 'kemasan' : f.source === 'ai' ? 'AI' : ''}</span>
            </button>
          ))}
          {results.length === 0 && <p className="muted small">Tidak ditemukan.</p>}
        </div>
      </section>
      <OnlineSearch q={q} onFound={onFound} />
      <button onClick={() => onNew(q)}><IconPlus width={18} /> Buat makanan baru{q ? ` "${q}"` : ''}</button>
    </div>
  )
}

function BarcodeTab({ onFound }: { onFound: (s: SheetState) => void }) {
  const [status, setStatus] = useState('')
  const [scanKey, setScanKey] = useState(0)
  const onCode = useCallback(async (code: string) => {
    setStatus(`Mencari ${code}…`)
    const local = await db.foods.where('barcode').equals(code).first()
    if (local) {
      setStatus('')
      return onFound({ mode: 'amount', food: local })
    }
    try {
      const p = await lookupBarcode(code)
      if (p) {
        setStatus('Ditemukan di Open Food Facts. Periksa datanya lalu simpan.')
        onFound({ mode: 'form', thenAdd: true, draft: { name: p.name, brand: p.brand, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat, barcode: code, source: 'off', servings: p.servingGrams ? [{ label: '1 sajian', grams: p.servingGrams }] : [] } })
      } else {
        setStatus('Produk belum ada di Open Food Facts. Isi manual dari label kemasan.')
        onFound({ mode: 'form', thenAdd: true, draft: { barcode: code, source: 'custom' } })
      }
    } catch (e) {
      setStatus((e as Error).message)
    }
  }, [onFound])
  return (
    <div className="stack">
      <BarcodeScanner key={scanKey} onCode={onCode} />
      {status && <div className="small muted">{status}</div>}
      <button className="btn-sm" onClick={() => { setStatus(''); setScanKey((k) => k + 1) }}>Scan ulang</button>
      <p className="tiny muted">Data produk kemasan dari Open Food Facts (database terbuka). Produk yang sudah pernah di-scan tersimpan di database Anda.</p>
    </div>
  )
}

type EditableItem = AiFoodItem & { include: boolean; save: boolean }

function PhotoTab({ date, meal, onDone }: { date: string; meal: Meal; onDone: () => void }) {
  const gemini = useKV<{ key: string }>('gemini')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [items, setItems] = useState<EditableItem[]>([])
  const [m, setM] = useState<Meal>(meal)

  function pick(f: File | undefined) {
    if (!f) return
    setFile(f)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(f))
    setItems([])
    setErr('')
  }
  async function analyze() {
    if (!file) return
    setBusy(true)
    setErr('')
    try {
      const res = await analyzeFoodPhoto(file, note)
      if (!res.length) setErr('Tidak ada makanan yang dikenali.')
      setItems(res.map((r) => ({ ...r, grams: Math.round(r.grams), kcal: Math.round(r.kcal), protein: round1(r.protein), carbs: round1(r.carbs), fat: round1(r.fat), include: true, save: false })))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const upd = (i: number, patch: Partial<EditableItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  async function addAll() {
    const chosen = items.filter((x) => x.include)
    for (const it of chosen) {
      let foodId: number | undefined
      if (it.save && it.grams > 0) {
        const f = 100 / it.grams
        foodId = await db.foods.add({ name: it.name, kcal: Math.round(it.kcal * f), protein: round1(it.protein * f), carbs: round1(it.carbs * f), fat: round1(it.fat * f), servings: [{ label: '1 porsi', grams: it.grams }], source: 'ai', favorite: 0, uses: 1 })
      }
      await db.foodLogs.add({ date, meal: m, foodId, name: it.name, grams: it.grams || undefined, amountLabel: `±${it.grams} g (AI)`, kcal: Math.round(it.kcal), protein: it.protein, carbs: it.carbs, fat: it.fat, createdAt: Date.now() })
    }
    onDone()
  }

  if (gemini === undefined || !gemini?.key) {
    return <div className="banner">Fitur ini butuh API key Gemini (gratis). Buka <a href="#/pengaturan">Pengaturan → AI Gemini</a> untuk mengisinya.</div>
  }
  const n = (s: string) => Number(s.replace(',', '.')) || 0
  return (
    <div className="stack">
      <label className="btn btn-primary">
        <IconCamera width={20} /> {file ? 'Ganti foto' : 'Ambil / pilih foto'}
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {preview && <img src={preview} alt="Foto makanan" style={{ borderRadius: 'var(--radius)', maxHeight: 280, objectFit: 'cover' }} />}
      {file && (
        <>
          <label className="field">Keterangan tambahan (opsional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. nasi setengah piring, ayam bagian dada" /></label>
          <button onClick={analyze} disabled={busy}>{busy ? 'Menganalisis…' : 'Analisis dengan AI'}</button>
        </>
      )}
      {err && <div className="error">{err}</div>}
      {items.length > 0 && (
        <section className="card stack">
          <div className="banner warn small">Ini perkiraan AI dan bisa meleset 20–40%. Periksa dan koreksi porsi sebelum menyimpan.</div>
          {items.map((it, i) => (
            <div key={i} className="stack" style={{ gap: 6, opacity: it.include ? 1 : 0.5, borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
              <div className="row">
                <input type="checkbox" checked={it.include} onChange={(e) => upd(i, { include: e.target.checked })} style={{ width: 22 }} aria-label="Sertakan" />
                <input value={it.name} onChange={(e) => upd(i, { name: e.target.value })} />
              </div>
              <div className="grid4" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                {(['grams', 'kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                  <label key={k} className="field tiny">{({ grams: 'gram', kcal: 'kkal', protein: 'prot', carbs: 'karbo', fat: 'lemak' })[k]}
                    <input type="number" inputMode="decimal" value={it[k]} style={{ padding: '6px 4px', textAlign: 'center' }}
                      onChange={(e) => {
                        const v = n(e.target.value)
                        if (k === 'grams' && it.grams > 0) {
                          const r = v / it.grams
                          upd(i, { grams: v, kcal: Math.round(it.kcal * r), protein: round1(it.protein * r), carbs: round1(it.carbs * r), fat: round1(it.fat * r) })
                        } else upd(i, { [k]: v })
                      }} />
                  </label>
                ))}
              </div>
              <label className="check small muted"><input type="checkbox" checked={it.save} onChange={(e) => upd(i, { save: e.target.checked })} /> Simpan ke database makanan saya</label>
            </div>
          ))}
          <div className="seg">
            {MEALS.map((x) => <button key={x.id} className={m === x.id ? 'on' : ''} onClick={() => setM(x.id)}>{x.label.replace('Makan ', '')}</button>)}
          </div>
          <button className="btn-primary" onClick={addAll} disabled={!items.some((x) => x.include)}>
            Tambah {items.filter((x) => x.include).length} item · {Math.round(items.filter((x) => x.include).reduce((s, x) => s + x.kcal, 0))} kkal
          </button>
        </section>
      )}
      <p className="tiny muted">Foto dikirim ke Google Gemini untuk dianalisis dan tidak disimpan di app. Di tier gratis, Google dapat memakai data tersebut untuk meningkatkan layanannya.</p>
    </div>
  )
}

function QuickTab({ date, meal, onDone }: { date: string; meal: Meal; onDone: () => void }) {
  const [name, setName] = useState('')
  const [v, setV] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const [m, setM] = useState<Meal>(meal)
  const n = (s: string) => Number(s.replace(',', '.')) || 0
  async function add() {
    if (!n(v.kcal)) return
    await db.foodLogs.add({ date, meal: m, name: name.trim() || 'Input cepat', kcal: Math.round(n(v.kcal)), protein: round1(n(v.protein)), carbs: round1(n(v.carbs)), fat: round1(n(v.fat)), createdAt: Date.now() })
    onDone()
  }
  return (
    <section className="card stack">
      <label className="field">Nama (opsional)<input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Makan di kondangan" /></label>
      <div className="grid2">
        <label className="field">Kalori (kkal)<input type="number" inputMode="decimal" value={v.kcal} onChange={(e) => setV({ ...v, kcal: e.target.value })} autoFocus /></label>
        <label className="field">Protein (g)<input type="number" inputMode="decimal" value={v.protein} onChange={(e) => setV({ ...v, protein: e.target.value })} /></label>
        <label className="field">Karbo (g)<input type="number" inputMode="decimal" value={v.carbs} onChange={(e) => setV({ ...v, carbs: e.target.value })} /></label>
        <label className="field">Lemak (g)<input type="number" inputMode="decimal" value={v.fat} onChange={(e) => setV({ ...v, fat: e.target.value })} /></label>
      </div>
      <div className="seg">
        {MEALS.map((x) => <button key={x.id} className={m === x.id ? 'on' : ''} onClick={() => setM(x.id)}>{x.label.replace('Makan ', '')}</button>)}
      </div>
      <button className="btn-primary" onClick={add} disabled={!n(v.kcal)}>Tambah</button>
    </section>
  )
}

export default function AddFood() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const date = params.get('d') ?? today()
  const meal = (params.get('meal') as Meal) ?? 'sarapan'
  const [tab, setTab] = useState<Tab>('cari')
  const [sheet, setSheet] = useState<SheetState>(null)
  const [openedAt] = useState(() => Date.now())
  const done = () => navigate(date === today() ? '/makan' : `/makan?d=${date}`, { replace: true })
  const added = useLiveQuery(() => db.foodLogs.where('createdAt').above(openedAt).toArray(), [openedAt]) ?? []
  const addedOne = () => setSheet(null)

  return (
    <>
      <TopBar back title={`Tambah · ${MEALS.find((m) => m.id === meal)?.label ?? ''}`} right={<span />} />
      <main>
        {added.length > 0 && (
          <div className="banner row between" style={{ position: 'sticky', top: 60, zIndex: 5 }}>
            <span className="small">✓ {added.length} item ditambahkan · {Math.round(added.reduce((t, l) => t + l.kcal, 0))} kkal<br /><span className="tiny muted ellipsis">{added.map((l) => l.name).join(', ')}</span></span>
            <button className="btn-primary btn-sm" onClick={done}>Selesai</button>
          </div>
        )}
        <div className="seg">
          {([['cari', 'Cari'], ['barcode', 'Barcode'], ['foto', 'Foto AI'], ['cepat', 'Cepat']] as [Tab, string][]).map(([id, l]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>
          ))}
        </div>
        {tab === 'cari' && <SearchTab onPick={(food) => setSheet({ mode: 'amount', food })} onNew={(name) => setSheet({ mode: 'form', thenAdd: true, draft: { name } })} onFound={setSheet} />}
        {tab === 'barcode' && <BarcodeTab onFound={setSheet} />}
        {tab === 'foto' && <PhotoTab date={date} meal={meal} onDone={done} />}
        {tab === 'cepat' && <QuickTab date={date} meal={meal} onDone={done} />}
      </main>
      <Sheet open={!!sheet} onClose={() => setSheet(null)}>
        {sheet?.mode === 'amount' && (
          <FoodAmount food={sheet.food} meal={meal} date={date} onDone={addedOne} onEdit={() => setSheet({ mode: 'form', thenAdd: true, draft: sheet.food })} />
        )}
        {sheet?.mode === 'form' && (
          <FoodForm initial={sheet.draft} onCancel={() => setSheet(null)} onSaved={(food) => setSheet(sheet.thenAdd ? { mode: 'amount', food } : null)} />
        )}
      </Sheet>
    </>
  )
}
