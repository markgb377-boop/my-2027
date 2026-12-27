// Every date is a plain 'YYYY-MM-DD' string. Arithmetic is done in UTC so that
// clock changes can never add or lose a day.
export type ISODate = string
const DAY = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')
const ms = (d: ISODate) => Date.parse(d + 'T00:00:00Z')
const iso = (t: number): ISODate => new Date(t).toISOString().slice(0, 10)

/** The calendar date on the phone's own clock. */
export const todayISO = (now = new Date()): ISODate =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

export const isValidDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s)) && iso(ms(s)) === s

export const addDays = (d: ISODate, n: number) => iso(ms(d) + n * DAY)
export const daysBetween = (a: ISODate, b: ISODate) => Math.round((ms(b) - ms(a)) / DAY)
/** 0 = Monday ... 6 = Sunday */
export const weekday = (d: ISODate) => (new Date(ms(d)).getUTCDay() + 6) % 7
export const weekStart = (d: ISODate) => addDays(d, -weekday(d))
export const weekDates = (d: ISODate) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(d), i))
export const monthOf = (d: ISODate) => d.slice(0, 7)
export const inRange = (d: ISODate, start: ISODate, end: ISODate) => d >= start && d <= end

/** Same day next month, clamped to the end of shorter months. */
export function addMonth(d: ISODate): ISODate {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return iso(Date.UTC(y, m, Math.min(day, last)))
}

const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' })
  return (d: ISODate) => f.format(ms(d))
}
export const formatShort = fmt({ day: 'numeric', month: 'short' })
export const formatFull = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
export const formatDay = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
export const formatMonth = fmt({ month: 'long' })

export function relativeDays(from: ISODate, to: ISODate): string {
  const n = daysBetween(from, to)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}
