import { afterEach, expect, test } from 'vitest'
import * as d from '../src/dates'

const tz = process.env.TZ
afterEach(() => { process.env.TZ = tz })

test('weeks run Monday to Sunday, including across new year', () => {
  expect(d.weekStart('2027-01-03')).toBe('2026-12-28')
  expect(d.weekStart('2026-12-28')).toBe('2026-12-28')
  expect(d.weekDates('2027-01-01').at(-1)).toBe('2027-01-03')
  expect(d.weekday('2027-01-03')).toBe(6)
})
test('clock changes neither add nor lose a day', () => {
  expect(d.addDays('2027-03-27', 2)).toBe('2027-03-29')
  expect(d.daysBetween('2027-03-27', '2027-03-29')).toBe(2)
  expect(d.daysBetween('2027-10-30', '2027-11-01')).toBe(2)
})
test('today follows the local clock either side of midnight in summer time', () => {
  process.env.TZ = 'Europe/London'
  expect(d.todayISO(new Date('2027-06-30T22:59:00Z'))).toBe('2027-06-30')
  expect(d.todayISO(new Date('2027-06-30T23:01:00Z'))).toBe('2027-07-01')
})
test('validity, month steps and UK wording', () => {
  expect(d.isValidDate('2027-02-29')).toBe(false)
  expect(d.isValidDate('2028-02-29')).toBe(true)
  expect(d.isValidDate('1/2/2027')).toBe(false)
  expect(d.addMonth('2027-01-31')).toBe('2027-02-28')
  expect(d.addMonth('2027-12-15')).toBe('2028-01-15')
  expect(d.formatFull('2027-02-01')).toBe('1 Feb 2027')
  expect(d.relativeDays('2027-01-01', '2027-01-02')).toBe('tomorrow')
})
