import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar, BarChart, CartesianGrid, Line, ComposedChart, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { TopBar } from '../App'
import { db } from '../db'
import { addDays, fmtDate, today } from '../lib/date'
import { useHabitGoals, useTargets } from '../lib/hooks'
import { movingAverage, weeklyRate } from '../lib/nutrition'
import { IconTrash } from '../components/Icons'

const RANGES = [
  { days: 30, label: '30 hari' },
  { days: 90, label: '3 bulan' },
  { days: 365, label: '1 tahun' },
  { days: 0, label: 'Semua' },
]
const shortDate = (d: string) => fmtDate(d, { day: 'numeric', month: 'short' })
const fmt = (n: number, d = 1) => n.toLocaleString('id-ID', { maximumFractionDigits: d })
const compact = (n: number) => (n >= 1000 ? fmt(n / 1000, 1) + 'rb' : fmt(n))
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10, fontSize: 13, color: 'var(--text)' }

function HabitChart({ title, data, dataKey, goal, color, unit }: { title: string; data: Record<string, unknown>[]; dataKey: string; goal: number; color: string; unit: string }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <h3>{title} <span className="tiny muted">(garis = target {fmt(goal)} {unit})</span></h3>
      <div className="chart sm">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="0" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
            <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => compact(v)} />
            <Tooltip cursor={{ fill: 'var(--line)', opacity: 0.4 }} contentStyle={tooltipStyle} formatter={(v) => [`${fmt(Number(v))} ${unit}`, title]} />
            <ReferenceLine y={goal} stroke="var(--muted)" strokeDasharray="4 4" />
            <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default function Progress() {
  const [range, setRange] = useState(90)
  const [date, setDate] = useState(today())
  const [kg, setKg] = useState('')
  const [showAll, setShowAll] = useState(false)
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? []
  const { profile, targets } = useTargets()
  const goals = useHabitGoals()
  const start14 = addDays(today(), -13)
  const logs = useLiveQuery(() => db.foodLogs.where('date').between(start14, today(), true, true).toArray(), [start14]) ?? []
  const habits = useLiveQuery(() => db.habits.where('date').between(start14, today(), true, true).toArray(), [start14]) ?? []

  const series = useMemo(() => {
    const ma = movingAverage(weights)
    const from = range ? addDays(today(), -range) : ''
    return ma.filter((p) => p.date >= from).map((p) => ({ ...p, t: Date.parse(p.date) }))
  }, [weights, range])

  const days14 = Array.from({ length: 14 }, (_, i) => addDays(start14, i))
  const calData = days14.map((d) => ({ label: shortDate(d), kcal: Math.round(logs.filter((l) => l.date === d).reduce((s, l) => s + l.kcal, 0)) }))
  const habitData = days14.map((d) => {
    const h = habits.find((x) => x.date === d)
    return { label: shortDate(d), water: (h?.waterMl ?? 0) / 1000, steps: h?.steps ?? 0, sleep: h?.sleepHours ?? 0 }
  })
  const loggedDays = calData.filter((d) => d.kcal > 0)
  const avgKcal = loggedDays.length ? Math.round(loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedDays.length) : 0

  const first = weights[0]
  const ma = movingAverage(weights)
  const current = ma[ma.length - 1]
  const rate = weeklyRate(weights)
  const toGo = profile && current ? current.avg - profile.goalWeight : null
  const eta = rate && rate < -0.05 && toGo && toGo > 0 ? addDays(today(), Math.round((toGo / -rate) * 7)) : null

  async function save() {
    const v = Number(kg.replace(',', '.'))
    if (!v || v < 20 || v > 400) return
    await db.weights.put({ date, kg: v })
    setKg('')
  }

  const yMin = series.length ? Math.floor(Math.min(...series.map((s) => s.kg)) - 1) : 0
  const yMax = series.length ? Math.ceil(Math.max(...series.map((s) => s.kg)) + 1) : 1

  return (
    <>
      <TopBar title="Progres" />
      <main>
        <section className="card stack">
          <h2>Catat berat badan</h2>
          <div className="row">
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} style={{ width: 150 }} />
            <input type="number" inputMode="decimal" step="0.1" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
            <button className="btn-primary" onClick={save}>Simpan</button>
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>Tips: timbang pagi hari setelah ke toilet, sebelum makan. Yang penting trennya, bukan angka harian.</p>
        </section>

        {weights.length > 0 && (
          <section className="card stack">
            <div className="grid3 center">
              <div><div className="tiny muted">Rata-rata 7 hari</div><div className="bold num">{fmt(current.avg)} kg</div></div>
              <div><div className="tiny muted">Sejak awal</div><div className={'bold num ' + (current.avg - first.kg <= 0 ? '' : 'warn')}>{current.avg - first.kg > 0 ? '+' : ''}{fmt(current.avg - first.kg)} kg</div></div>
              <div><div className="tiny muted">Laju / minggu</div><div className="bold num">{rate === null ? '–' : `${rate > 0 ? '+' : ''}${fmt(rate, 2)} kg`}</div></div>
            </div>
            {profile && toGo !== null && (
              <p className="small" style={{ margin: 0 }}>
                {toGo <= 0 ? '🎉 Target berat tercapai!' : <>Sisa <b>{fmt(toGo)} kg</b> menuju target {fmt(profile.goalWeight)} kg.{eta ? <> Dengan laju sekarang, perkiraan tercapai <b>{fmtDate(eta, { day: 'numeric', month: 'long', year: 'numeric' })}</b>.</> : rate === null ? ' Perkiraan muncul setelah ±1 minggu data.' : ''}</>}
              </p>
            )}
            <div className="seg">
              {RANGES.map((r) => <button key={r.days} className={range === r.days ? 'on' : ''} onClick={() => setRange(r.days)}>{r.label}</button>)}
            </div>
            <h3>Berat badan (kg): titik = harian, garis = rata-rata 7 hari</h3>
            <div className="chart">
              <ResponsiveContainer>
                <ComposedChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => shortDate(new Date(t).toISOString().slice(0, 10))} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis domain={[yMin, yMax]} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(t) => fmtDate(new Date(Number(t)).toISOString().slice(0, 10))}
                    formatter={(v, name) => [`${fmt(Number(v))} kg`, name === 'avg' ? 'Rata-rata 7 hari' : 'Timbangan']} />
                  {profile && <ReferenceLine y={profile.goalWeight} ifOverflow="hidden" stroke="var(--accent)" strokeDasharray="4 4" label={{ value: 'Target', position: 'insideTopLeft', fontSize: 11, fill: 'var(--muted)' }} />}
                  <Scatter dataKey="kg" fill="var(--muted)" fillOpacity={0.55} r={3} isAnimationActive={false} />
                  <Line dataKey="avg" stroke="var(--accent)" strokeWidth={2} dot={false} type="monotone" isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <section className="card stack">
          <h2>Kalori masuk, 14 hari</h2>
          <p className="small muted" style={{ margin: 0 }}>
            Rata-rata {fmt(avgKcal, 0)} kkal/hari ({loggedDays.length} hari tercatat){targets ? ` · target ${fmt(targets.kcal, 0)} kkal (garis putus-putus)` : ''}
          </p>
          <div className="chart">
            <ResponsiveContainer>
              <BarChart data={calData} margin={{ top: 6, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
                <YAxis tickLine={false} axisLine={false} width={48} />
                <Tooltip cursor={{ fill: 'var(--line)', opacity: 0.4 }} contentStyle={tooltipStyle} formatter={(v) => [`${fmt(Number(v), 0)} kkal`, 'Kalori']} />
                {targets && <ReferenceLine y={targets.kcal} stroke="var(--muted)" strokeDasharray="4 4" />}
                <Bar dataKey="kcal" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card stack" style={{ gap: 14 }}>
          <h2>Kebiasaan, 14 hari</h2>
          <HabitChart title="Air minum" data={habitData} dataKey="water" goal={goals.waterMl / 1000} color="var(--water)" unit="L" />
          <HabitChart title="Langkah" data={habitData} dataKey="steps" goal={goals.steps} color="var(--accent)" unit="langkah" />
          <HabitChart title="Tidur" data={habitData} dataKey="sleep" goal={goals.sleepHours} color="var(--protein)" unit="jam" />
        </section>

        {weights.length > 0 && (
          <section className="card">
            <h2>Riwayat berat</h2>
            <div className="list">
              {[...ma].reverse().slice(0, showAll ? undefined : 10).map((w) => (
                <div key={w.date} className="list-item small">
                  <span className="grow">{fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span className="num bold">{fmt(w.kg)} kg</span>
                  <span className="num muted" style={{ width: 70, textAlign: 'right' }}>rata² {fmt(w.avg)}</span>
                  <button className="icon-btn" aria-label="Hapus" onClick={() => db.weights.delete(w.date)}><IconTrash width={16} /></button>
                </div>
              ))}
            </div>
            {!showAll && ma.length > 10 && <button className="btn-sm btn-block" onClick={() => setShowAll(true)}>Tampilkan semua ({ma.length})</button>}
          </section>
        )}
      </main>
    </>
  )
}
