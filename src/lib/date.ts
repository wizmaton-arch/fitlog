const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function today(): string {
  return toISODate(new Date())
}
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(s: string, n: number): string {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000)
}
export function fmtDate(s: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return parseDate(s).toLocaleDateString('id-ID', opts)
}
export function fmtDayLabel(s: string): string {
  const t = today()
  if (s === t) return 'Hari ini'
  if (s === addDays(t, -1)) return 'Kemarin'
  if (s === addDays(t, 1)) return 'Besok'
  return fmtDate(s, { weekday: 'long', day: 'numeric', month: 'long' })
}
export function fmtDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return `${h}j ${pad(m)}m`
}
export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}
