import { expect, test } from 'vitest'
import example from '../seed.example.json'
import * as l from '../src/logic'
import { dataSchema } from '../src/schema'

const make = () => dataSchema.parse(example.data)

test('counts days in the current week only', () => {
  const d = make()
  for (const x of ['2027-01-03', '2027-01-04', '2027-01-06', '2027-01-10', '2027-01-11']) l.toggleHabit(d, 'stretch', x)
  expect(l.progressText(d.habits[0]!, l.habitCount(d, d.habits[0]!, '2027-01-07'))).toBe('3 of 7 days')
  l.toggleHabit(d, 'stretch', '2027-01-06')
  expect(d.log['2027-01-06']).toBeUndefined()
})
test('a met weekly target moves aside, but can still be unticked on its day', () => {
  const d = make()
  l.toggleHabit(d, 'swim', '2027-01-04'); l.toggleHabit(d, 'swim', '2027-01-05')
  expect(l.habitsFor(d, '2027-01-05').due.map(h => h.id)).toContain('swim')
  expect(l.habitsFor(d, '2027-01-06').met.map(h => h.id)).toEqual(['swim'])
  expect(l.habitsFor(d, '2027-01-11').due.map(h => h.id)).toContain('swim')
})
test('monthly habits reset with the month, and day-specific habits wait', () => {
  const d = make()
  d.habits.push({ id: 'm', goalId: 'learn', title: 'M', period: 'month', target: 1, days: [], essential: false }, { id: 's', goalId: 'learn', title: 'S', period: 'week', target: 1, days: [6], essential: false })
  l.toggleHabit(d, 'm', '2027-01-31')
  expect(l.habitCount(d, d.habits[2]!, '2027-01-01')).toBe(1)
  expect(l.habitCount(d, d.habits[2]!, '2027-02-01')).toBe(0)
  expect(l.habitsFor(d, '2027-01-09').due.some(h => h.id === 's')).toBe(false)
  expect(l.habitsFor(d, '2027-01-10').due.some(h => h.id === 's')).toBe(true)
})
test('light weeks include both end dates and show only essentials', () => {
  const d = make()
  const n = (day: string) => l.habitsFor(d, day).due.length
  expect([n('2027-02-14'), n('2027-02-15'), n('2027-02-21'), n('2027-02-22')]).toEqual([2, 1, 1, 2])
  expect(l.habitsFor(d, '2027-02-15', true).due.length).toBe(2)
  d.lightWeeks = [{ start: '2027-01-04', end: '2027-01-10' }]
  expect(l.courseFor(d, '2027-01-04').tasks.map(t => t.id)).toEqual(['p1a'])
})
test('course weeks turn over on Monday, and unfinished tasks stay available', () => {
  const d = make()
  expect(l.courseFor(d, '2027-01-03')).toMatchObject({ week: null, next: { id: 'p1' } })
  expect(l.courseFor(d, '2027-01-10')).toMatchObject({ number: 1, total: 2 })
  expect(l.courseFor(d, '2027-01-11').number).toBe(2)
  expect(l.courseFor(d, '2027-01-11').earlier.length).toBe(2)
})
test('pausing hides a goal’s habits and course, and it offers itself again', () => {
  const d = make()
  d.goals[0]!.paused = d.goals[1]!.paused = true
  expect(l.habitsFor(d, '2027-01-05').due).toEqual([])
  expect(l.courseFor(d, '2027-01-05').week).toBeNull()
  expect(l.goalsReadyToResume(d, '2027-04-30')).toEqual([])
  expect(l.goalsReadyToResume(d, '2027-05-01').map(g => g.id)).toEqual(['garden'])
})
test('key dates show what is on now and everything sharing the next date', () => {
  const d = make()
  d.dates.push({ id: 'd2', label: 'Same day', start: '2027-04-10', end: null }, { id: 'd3', label: 'Later', start: '2027-05-01', end: null })
  expect(l.nextDates(d, '2027-04-10').next.length).toBe(2)
  expect(l.nextDates(d, '2027-04-11')).toMatchObject({ now: [{ id: 'd1' }], next: [{ id: 'd3' }] })
  expect(l.nextDates(d, '2027-06-01')).toEqual({ now: [], next: [] })
})
test('turns alternate each Monday', () => {
  expect(['2027-01-04', '2027-01-10', '2027-01-11', '2027-01-18', '2026-12-31'].map(x => l.turnIndex('2027-01-04', x))).toEqual([0, 0, 1, 0, 1])
})
test('stones and pounds round trip without showing 14 lb', () => {
  expect(l.parseStLb('12', '4.5')).toBe(172.5)
  expect(l.formatStLb(172.5)).toBe('12 st 4.5 lb')
  expect(l.formatStLb(167.97)).toBe('12 st 0 lb')
  for (const [s, p] of [['12', '14'], ['12.5', '0'], ['', '3'], ['12', '-1'], ['x', '1']] as const) expect(l.parseStLb(s, p)).toBeNull()
})
test('warns only above 2 lb a week', () => {
  const r = (lb: number) => l.weeklyRate(200, 200 - lb, '2027-05-01', '2027-07-10') // ten weeks
  expect(l.isTooFast(r(20))).toBe(false)
  expect(l.isTooFast(r(20.1))).toBe(true)
  expect(l.weeklyRate(150, 160, '2027-05-01', '2027-07-10')).toBe(0)
  expect(l.weeklyRate(200, 190, '2027-07-10', '2027-07-10')).toBeNull()
})
test('maintenance begins the day after the target date, and weigh-ins become optional', () => {
  const d = make()
  Object.assign(d.health, { startLb: 200, targetLb: 190, targetDate: '2027-07-10' })
  expect([l.inMaintenance(d, '2027-07-10'), l.weighInDue(d, '2027-07-10')]).toEqual([false, true])
  expect([l.inMaintenance(d, '2027-07-11'), l.weighInDue(d, '2027-07-11')]).toEqual([true, false])
  l.recordWeight(d, '2027-07-05', 195)
  expect(l.weighInDue(d, '2027-07-06')).toBe(false)
})
test('debts: highest rate first, monthly minimums, no account numbers', () => {
  const d = make()
  const debt = (id: string, rate: number, balancePence: number) => ({ id, name: id, rate, balancePence, minimumPence: 100, history: [], paidMonths: [] as string[] })
  d.debts = [debt('a', 5, 100), debt('b', 30, 0), debt('c', 20, 900), debt('e', 20, 300)]
  expect(l.overpayFirst(d.debts)?.id).toBe('e')
  d.debts[0]!.paidMonths = ['2027-01']
  expect(l.minimumsLeft(d, '2027-01-31').length).toBe(2)
  expect(l.minimumsLeft(d, '2027-02-01').length).toBe(3)
  expect(l.looksLikeAccountNumber('Card 1234 5678')).toBe(true)
  expect(l.looksLikeAccountNumber('Store card 2027')).toBe(false)
  expect([l.parsePounds('£1,250.50'), l.parsePounds('19.99'), l.parsePounds('-5'), l.parsePounds('abc')]).toEqual([125050, 1999, null, null])
})
test('the suggested next action skips what is already ticked today', () => {
  const d = make()
  Object.assign(d.health, { startLb: 200, targetLb: 190 })
  expect(l.nextAction(d, d.goals[0]!, '2027-01-05')).toBe('Ten-minute stretch')
  l.toggleHabit(d, 'stretch', '2027-01-05')
  expect(l.nextAction(d, d.goals[0]!, '2027-01-05')).toBe('Swim')
})
