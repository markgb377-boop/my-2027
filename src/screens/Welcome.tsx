import { parseFile } from '../backup'
import example from '../../seed.example.json'
import type { Data } from '../schema'
import { ImportButton } from '../ImportButton'
import { useStore } from '../store'

export function Welcome({ onImported }: { onImported: (d: Data) => void }) {
  const { today, replace } = useStore()
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  return <main className="welcome">
    <img src="./icon.svg" alt="" width="88" height="88" />
    <h1>My 2027</h1>
    <p>A two-minute daily check-in that stays on your phone.</p>
    {iphone && !installed && <section className="callout warn"><b>Add this to your Home Screen first.</b><br />In Safari, tap Share (it may be under ⋯), then “Add to Home Screen”. Open the app from there before you import, because Safari and the app keep separate data.</section>}
    <ImportButton primary label="Import my file" onDone={onImported} />
    <button className="btn" onClick={() => { const r = parseFile(JSON.stringify(example), today); location.hash = '#/today'; if (r.ok) replace(r.data) }}>Look around with example data</button>
    <p className="sub">Choose your seed.json, or a backup you exported earlier.</p>
  </main>
}
