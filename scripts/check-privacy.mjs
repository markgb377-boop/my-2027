// Fails if anything written in seed.json appears in the built site or in files git would publish.
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

if (!existsSync('seed.json')) { console.error('seed.json is needed to know what to look for.'); process.exit(1) }
if (!existsSync('dist')) { console.error('Run the build first.'); process.exit(1) }
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const phrases = new Set()
const collect = v => {
  if (typeof v === 'string') { if (v.length >= 10 && v.includes(' ')) phrases.add(v.toLowerCase()) }
  else if (v && typeof v === 'object') Object.values(v).forEach(collect)
}
collect(JSON.parse(readFileSync('seed.json', 'utf8')).data)
// Optional extra words, one per line, in a git-ignored file.
if (existsSync('private-words.local')) readFileSync('private-words.local', 'utf8').split('\n').filter(Boolean).forEach(w => phrases.add(w.toLowerCase()))
const tracked = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean)
let bad = 0
for (const f of [...walk('dist'), ...tracked]) {
  if (/(^|\/)seed\.json$/.test(f)) { console.error(`${f} would be published`); bad++ }
  const text = readFileSync(f, 'utf8').toLowerCase()
  for (const p of phrases) if (text.includes(p)) { console.error(`Personal text in ${f}: "${p}"`); bad++ }
}
console.log(bad ? `${bad} problem(s) found` : `Clean: checked ${phrases.size} phrases`)
process.exit(bad ? 1 : 0)
