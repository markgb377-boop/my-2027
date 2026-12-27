// Runs the built app as a phone would, then stops the server to prove it works offline.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { port: 4317, strictPort: true }, logLevel: 'error' })
const browser = await chromium.launch()
const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'en-GB', timezoneId: 'Europe/London' })
const page = await context.newPage()
page.setDefaultTimeout(8000)
const errors = [], outside = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => m.type() === 'error' && errors.push(m.text()))
page.on('request', r => { if (!/^(http:\/\/localhost:4317|blob:|data:)/.test(r.url())) outside.push(r.url()) })
// Chromium's share sheet can't be driven, so take the download path.
await page.addInitScript(() => { navigator.canShare = () => false })
await page.clock.setFixedTime(new Date('2027-01-05T09:00:00Z'))
const box = name => page.getByRole('checkbox', { name })
const checked = (l, v) => l.and(page.locator(`[aria-checked=${v}]`)).waitFor()
try {
  await page.goto('http://localhost:4317/')
  await page.getByText('Add this to your Home Screen first').waitFor()
  await page.evaluate(() => navigator.serviceWorker.ready)
  const file = page.locator('input[type=file]')
  await file.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{oops') })
  await page.getByText('isn’t readable JSON').waitFor()
  await file.setInputFiles('seed.example.json')

  // First launch: weights, with the pace warning
  const st = page.getByLabel('Stones'), lb = page.getByLabel('Pounds')
  await st.nth(0).fill('14'); await lb.nth(0).fill('0'); await st.nth(1).fill('11'); await lb.nth(1).fill('0')
  await page.getByLabel('Target date').fill('2027-03-02')
  await page.getByText('That’s a fast pace').waitFor()
  await page.getByLabel('Target date').fill('2027-08-31')
  await page.getByText('within the 2 lb a week guide').waitFor()
  await page.getByRole('button', { name: 'Save weights' }).click()

  await box('Ten-minute stretch').click()
  await box('Watch a throwing demo').click()
  await page.getByText('1 of 7 days').waitFor()
  await page.getByLabel('One-line note').fill('Good start')

  // The server goes away: reload from the installed copy
  await new Promise(r => { server.httpServer.closeAllConnections?.(); server.httpServer.close(r) })
  await context.setOffline(true)
  await page.reload()
  await checked(box('Ten-minute stretch'), true)
  assert.equal(await page.getByLabel('One-line note').inputValue(), 'Good start')

  // Debt, including refusing an account number
  await page.getByRole('link', { name: 'Goals' }).click()
  await page.getByRole('link', { name: /Clear the decks/ }).click()
  await page.getByRole('button', { name: 'Add a debt' }).click()
  await page.getByLabel('Nickname').fill('1234 5678 9012'); await page.getByLabel('Balance').fill('500'); await page.getByLabel('Interest rate').fill('20')
  await page.getByRole('button', { name: 'Save debt' }).click()
  await page.getByText('looks like an account number').waitFor()
  await page.getByLabel('Nickname').fill('Store card')
  await page.getByRole('button', { name: 'Save debt' }).click()
  await page.getByText('£500', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Pause this goal' }).click()
  await page.getByText('This goal is resting').waitFor()

  // Export, delete everything, then restore
  await page.getByRole('link', { name: 'Settings' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
  const saved = await download.path()
  assert.equal(JSON.parse(readFileSync(saved, 'utf8')).data.debts[0].name, 'Store card')
  await page.getByRole('button', { name: 'Delete all data' }).click()
  await page.getByRole('button', { name: 'Delete all', exact: true }).click()
  await page.getByRole('button', { name: 'Import my file' }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Import my file' }).waitFor()
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(saved) })
  await checked(box('Ten-minute stretch'), true)
  await checked(box('Watch a throwing demo'), true)

  // Midnight passes while the app is open
  await page.clock.setFixedTime(new Date('2027-01-06T00:01:00Z'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await checked(box('Ten-minute stretch'), false)
  await page.getByText('Wednesday 6 January').waitFor()

  assert.deepEqual(outside, [], 'the app contacted another server')
  assert.deepEqual(errors, [])
  console.log('End-to-end passed, offline included')
} catch (e) { console.error('Page errors:', errors); await page.screenshot({ path: 'node_modules/e2e-failure.png' }).catch(() => {}); throw e } finally { await browser.close() }
process.exit(0)
