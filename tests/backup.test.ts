import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { backupDue, makeBackup, parseFile } from '../src/backup'
import * as db from '../src/db'
import { recordWeight, setBalance, toggleHabit } from '../src/logic'

const text = readFileSync('seed.example.json', 'utf8')
const load = (t = text) => { const r = parseFile(t, '2027-01-01'); if (!r.ok) throw new Error(r.error); return r.data }

test('a full backup comes back identical', () => {
  const d = load()
  toggleHabit(d, 'swim', '2027-01-02'); recordWeight(d, '2027-01-02', 170.5)
  d.notes['2027-01-02'] = 'Café “quotes” 🌿'; d.course[0]!.tasks[0]!.done = true
  d.debts.push({ id: 'x', name: 'Card', balancePence: 1, rate: 19.9, minimumPence: 1, history: [], paidMonths: ['2027-01'] })
  setBalance(d.debts[0]!, '2027-01-02', 4321)
  expect(load(makeBackup(d, '2027-01-03'))).toEqual(d)
})
test('bad files are refused with a reason', () => {
  const edit = (fn: (x: any) => void) => { const x = JSON.parse(text); fn(x); return parseFile(JSON.stringify(x), '2027-01-01') }
  for (const t of ['', '{"app":"my-2027"', 'null', '[]', '{"app":"other","version":1,"data":{}}']) expect(parseFile(t, '2027-01-01').ok).toBe(false)
  expect(edit(x => { x.version = 99 })).toMatchObject({ ok: false, error: expect.stringContaining('newer version') })
  expect(edit(x => { x.data.dates[0].start = '2027-02-30' })).toMatchObject({ ok: false, error: expect.stringContaining('dates') })
  expect(edit(x => { x.data.habits[1].id = 'stretch' })).toMatchObject({ ok: false, error: expect.stringContaining('share the same id') })
  expect(edit(x => { x.data.log = { nonsense: ['a'] } }).ok).toBe(false)
})
test('the reminder comes every seven days and can wait a day', () => {
  const d = load()
  expect([backupDue(d, '2027-01-07'), backupDue(d, '2027-01-08')]).toEqual([false, true])
  d.exportSnoozedUntil = '2027-01-09'
  expect([backupDue(d, '2027-01-08'), backupDue(d, '2027-01-09')]).toEqual([false, true])
  d.lastExport = '2027-01-09'
  expect([backupDue(d, '2027-01-15'), backupDue(d, '2027-01-16')]).toEqual([false, true])
})
test('storage keeps the newest save and clears fully', async () => {
  expect(await db.load()).toBeNull()
  const a = load(), b = load(); a.notes['2027-01-01'] = 'old'; b.notes['2027-01-01'] = 'new'
  await Promise.all([db.save(a), db.save(b)])
  expect(await db.load()).toEqual(b)
  await db.clear()
  expect(await db.load()).toBeNull()
})
test.runIf(existsSync('seed.json'))('the private seed file is valid', () => {
  expect(parseFile(readFileSync('seed.json', 'utf8'), '2027-01-01')).toMatchObject({ ok: true })
})
