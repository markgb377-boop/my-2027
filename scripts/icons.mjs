// Regenerates the PNG icons from public/icon.svg.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const svg = readFileSync('public/icon.svg', 'utf8')
const b = await chromium.launch()
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg}`)
  await p.screenshot({ path: `public/${name}.png` })
}
await b.close()
