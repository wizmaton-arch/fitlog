export function Ring({ value, max, children }: { value: number; max: number; children?: React.ReactNode }) {
  const r = 64
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  const over = max > 0 && value > max
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 150 150" width="150" height="150">
        <circle cx="75" cy="75" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
        <circle
          cx="75" cy="75" r={r} fill="none"
          stroke={over ? 'var(--danger)' : 'var(--accent)'} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 75 75)"
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  )
}

export function MacroBar({ label, value, max, color, unit = 'g' }: { label: string; value: number; max?: number; color: string; unit?: string }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row between small">
        <span>{label}</span>
        <span className="num muted">{Math.round(value)}{max ? ` / ${max}` : ''} {unit}</span>
      </div>
      <div className={'bar' + (max && value > max * 1.05 ? ' over' : '')}>
        <span style={{ width: pct + '%', background: max && value > max * 1.05 ? undefined : color }} />
      </div>
    </div>
  )
}
