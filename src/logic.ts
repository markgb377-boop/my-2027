import { addDays, daysBetween, inRange, monthOf, weekDates, weekday, weekStart, type ISODate } from './dates'
import type { Data, Debt, Goal, Habit, Task } from './schema'

// ---------- Light weeks ----------
export const lightWeek = (d: Data, day: ISODate) => d.lightWeeks.find(r => inRange(day, r.start, r.end)) ?? null

// ---------- Habits ----------
export const isDone = (d: Data, habitId: string, day: ISODate) => !!d.log[day]?.includes(habitId)

export function habitCount(d: Data, h: Habit, day: ISODate): number {
  if (h.period === 'week') return weekDates(day).filter(x => isDone(d, h.id, x)).length
  return Object.keys(d.log).filter(x => monthOf(x) === monthOf(day) && isDone(d, h.id, x)).length
}

export function progressText(h: Habit, count: number): string {
  if (h.period === 'month') return h.target === 1 ? (count ? 'Done this month' : 'Once this month') : `${count} of ${h.target} this month`
  if (h.target === 1) return count ? 'Done this week' : 'Once this week'
  return `${count} of ${h.target} ${h.target === 7 ? 'days' : 'times'}`
}

export const activeGoal = (d: Data, goalId: string) => !d.goals.find(g => g.id === goalId)?.paused

/** Habits to show on a day, plus those whose target was already met on another day. */
export function habitsFor(d: Data, day: ISODate, showAll = false): { due: Habit[]; met: Habit[] } {
  const light = !!lightWeek(d, day) && !showAll
  const due: Habit[] = [], met: Habit[] = []
  for (const h of d.habits) {
    if (!activeGoal(d, h.goalId)) continue
    const doneToday = isDone(d, h.id, day)
    if (light && !h.essential && !doneToday) continue
    if (h.days.length && !h.days.includes(weekday(day)) && !doneToday) continue
    if (h.target < 7 && !doneToday && habitCount(d, h, day) >= h.target) met.push(h)
    else due.push(h)
  }
  return { due, met }
}

export function toggleHabit(d: Data, habitId: string, day: ISODate) {
  const ids = d.log[day] ?? []
  const next = ids.includes(habitId) ? ids.filter(x => x !== habitId) : [...ids, habitId]
  if (next.length) d.log[day] = next; else delete d.log[day]
}

// ---------- Course ----------
export function courseFor(d: Data, day: ISODate, showAll = false) {
  const paused = d.goals.some(g => g.kind === 'course' && g.paused)
  const start = weekStart(day)
  const weeks = paused ? [] : [...d.course].sort((a, b) => a.start.localeCompare(b.start))
  const index = weeks.findIndex(w => weekStart(w.start) === start)
  const week = weeks[index] ?? null
  const light = !!lightWeek(d, day) && !showAll
  const keep = (t: Task) => !light || t.essential || t.done
  return {
    week, number: index + 1, total: weeks.length,
    tasks: week?.tasks.filter(keep) ?? [],
    earlier: light ? [] : weeks.filter(w => weekStart(w.start) < start).flatMap(w => w.tasks).filter(t => !t.done),
    next: weeks.find(w => weekStart(w.start) > start) ?? null,
  }
}

// ---------- Key dates ----------
/** Anything in progress, then everything sharing the next upcoming start date. */
export function nextDates(d: Data, day: ISODate) {
  const sorted = [...d.dates].sort((a, b) => a.start.localeCompare(b.start))
  const now = sorted.filter(x => x.start < day && x.end !== null && x.end >= day)
  const first = sorted.find(x => x.start >= day)
  return { now, next: first ? sorted.filter(x => x.start === first.start) : [] }
}

// ---------- Taking turns ----------
/** 0 or 1: whose turn it is in the week containing `day`. */
export const turnIndex = (anchorWeek: ISODate, day: ISODate): 0 | 1 =>
  Math.abs(daysBetween(weekStart(anchorWeek), weekStart(day)) / 7) % 2 as 0 | 1

// ---------- Weight ----------
export const latestWeighIn = (d: Data) =>
  d.health.weighIns.reduce<{ date: ISODate; lb: number } | null>((a, b) => (!a || b.date > a.date ? b : a), null)

export const inMaintenance = (d: Data, day: ISODate) => !!d.health.targetDate && day > d.health.targetDate

/** Pounds a week needed to reach the target; 0 if already there, null if it can't be worked out. */
export function weeklyRate(currentLb: number, targetLb: number, from: ISODate, targetDate: ISODate): number | null {
  if (currentLb <= targetLb) return 0
  const days = daysBetween(from, targetDate)
  return days <= 0 ? null : (currentLb - targetLb) / (days / 7)
}
export const isTooFast = (rate: number | null) => rate !== null && rate > 2 + 1e-9

export function weighInDue(d: Data, day: ISODate, showAll = false): boolean {
  const g = d.goals.find(x => x.kind === 'weight')
  if (!g || g.paused || d.health.startLb === null || inMaintenance(d, day)) return false
  if (lightWeek(d, day) && !showAll) return false
  return !d.health.weighIns.some(w => weekStart(w.date) === weekStart(day) && w.date !== day)
}

export function recordWeight(d: Data, day: ISODate, lb: number) {
  d.health.weighIns = [...d.health.weighIns.filter(w => w.date !== day), { date: day, lb }]
    .sort((a, b) => a.date.localeCompare(b.date))
}

const round1 = (n: number) => Math.round(n * 10) / 10
export function toStLb(total: number) {
  const t = round1(total)
  const st = Math.floor(t / 14)
  return { st, lb: round1(t - st * 14) }
}
export const formatStLb = (total: number) => { const { st, lb } = toStLb(total); return `${st} st ${lb} lb` }
export function parseStLb(st: string, lb: string): number | null {
  if (!st.trim()) return null
  const s = Number(st), l = Number((lb.trim() || '0').replace(',', '.'))
  if (!Number.isInteger(s) || s < 3 || s > 60 || !Number.isFinite(l) || l < 0 || l >= 14) return null
  return round1(s * 14 + l)
}

// ---------- Debt ----------
export const totalOwed = (d: Data) => d.debts.reduce((n, x) => n + x.balancePence, 0)
/** Highest rate first; if two rates match, the smaller balance. */
export const overpayFirst = (debts: Debt[]): Debt | null =>
  debts.filter(x => x.balancePence > 0).sort((a, b) => b.rate - a.rate || a.balancePence - b.balancePence)[0] ?? null
export const minimumsLeft = (d: Data, day: ISODate) =>
  d.debts.filter(x => x.balancePence > 0 && !x.paidMonths.includes(monthOf(day)))
export function setBalance(debt: Debt, day: ISODate, balancePence: number) {
  debt.balancePence = balancePence
  debt.history = [...debt.history.filter(h => h.date !== day), { date: day, balancePence }].sort((a, b) => a.date.localeCompare(b.date))
}
/** Catches card and account numbers typed as a name: six or more digits, even if spaced out. */
export const looksLikeAccountNumber = (s: string) => /(\d[\s-]*){6,}/.test(s)

const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
export const formatPence = (p: number) => gbp.format(p / 100).replace(/\.00$/, '')
export function parsePounds(s: string): number | null {
  const clean = s.replace(/[£,\s]/g, '')
  return /^\d{1,9}(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null
}

// ---------- Goals ----------
export type Bar = { label: string; done: number; target: number; text: string }

export function goalBars(d: Data, g: Goal, day: ISODate): Bar[] {
  const bars: Bar[] = d.habits.filter(h => h.goalId === g.id).map(h => {
    const done = habitCount(d, h, day)
    return { label: h.title, done, target: h.target, text: progressText(h, done) }
  })
  if (g.kind === 'course') {
    const { week, number, total, next } = courseFor(d, day)
    if (week) {
      const done = week.tasks.filter(t => t.done).length
      bars.push({ label: `Week ${number} of ${total}`, done, target: week.tasks.length, text: `${done} of ${week.tasks.length} tasks` })
    } else if (next) bars.push({ label: 'Course', done: 0, target: 1, text: `Starts ${relTo(day, next.start)}` })
  }
  if (g.kind === 'debt' && d.debts.length) {
    const open = d.debts.filter(x => x.balancePence > 0)
    const paid = open.length - minimumsLeft(d, day).length
    if (open.length) bars.push({ label: 'Minimums paid', done: paid, target: open.length, text: `${paid} of ${open.length} this month` })
  }
  for (const l of g.lists) if (l.tickable && l.items.length) {
    const done = l.items.filter(i => i.done).length
    bars.push({ label: l.title, done, target: l.items.length, text: `${done} of ${l.items.length}` })
  }
  return bars
}
const relTo = (a: ISODate, b: ISODate) => { const n = daysBetween(a, b); return n === 1 ? 'tomorrow' : `in ${n} days` }

/** The person's own next action, or a sensible suggestion when it's blank. */
export function nextAction(d: Data, g: Goal, day: ISODate): string {
  if (g.nextAction.trim()) return g.nextAction
  if (g.kind === 'weight' && d.health.startLb === null) return 'Add your start and target weight'
  if (g.kind === 'course') {
    const c = courseFor(d, day)
    const t = c.tasks.find(x => !x.done) ?? c.earlier[0] ?? c.next?.tasks.find(x => !x.done)
    if (t) return t.text
  }
  if (g.kind === 'debt') {
    if (!d.debts.length) return 'Add your balances and rates'
    const first = overpayFirst(d.debts)
    return first ? `Put anything extra towards ${first.name}` : 'All clear. Enjoy it!'
  }
  const item = g.lists.filter(l => l.tickable).flatMap(l => l.items).find(i => !i.done)
  if (item) return item.text
  const h = d.habits.find(x => x.goalId === g.id && !isDone(d, x.id, day) && habitCount(d, x, day) < x.target)
  return h ? h.title : 'Nothing needed right now'
}

export const goalsReadyToResume = (d: Data, day: ISODate) =>
  d.goals.filter(g => g.paused && g.resumeHint !== null && g.resumeHint <= day)

export const recentDays = (today: ISODate) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
