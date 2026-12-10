import { addDays, fmtDayLabel, today } from '../lib/date'
import { IconLeft, IconRight } from './Icons'

export function DateNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const isToday = date === today()
  return (
    <div className="row between card" style={{ padding: 6 }}>
      <button className="icon-btn" aria-label="Hari sebelumnya" onClick={() => onChange(addDays(date, -1))}><IconLeft /></button>
      <label className="bold" style={{ position: 'relative' }}>
        {fmtDayLabel(date)}
        <input
          type="date" value={date} max={today()} aria-label="Pilih tanggal"
          onChange={(e) => e.target.value && onChange(e.target.value)}
          style={{ position: 'absolute', inset: 0, opacity: 0 }}
        />
      </label>
      <button className="icon-btn" aria-label="Hari berikutnya" disabled={isToday} onClick={() => onChange(addDays(date, 1))}><IconRight /></button>
    </div>
  )
}
