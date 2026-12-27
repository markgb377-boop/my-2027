import { useRef, useState } from 'react'
import { parseFile } from './backup'
import type { Data } from './schema'
import { useStore } from './store'
import { Dialog } from './ui'

export function ImportButton({ label, primary, onDone }: { label: string; primary?: boolean; onDone: (d: Data) => void }) {
  const { data, today, replace } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Data | null>(null)
  const accept = (d: Data) => { replace(d); setPending(null); void navigator.storage?.persist?.(); onDone(d) }
  return <>
    <button className={`btn ${primary ? 'primary' : ''}`} onClick={() => input.current?.click()}>{label}</button>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={async e => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      let text: string
      try { text = await file.text() } catch { return setError('That file couldn’t be opened. If it’s in iCloud, download it first.') }
      const r = parseFile(text, today)
      if (!r.ok) return setError(r.error)
      setError('')
      if (data) setPending(r.data); else accept(r.data)
    }} />
    {error && <p className="error" role="alert">{error}</p>}
    {pending && <Dialog title="Replace everything on this phone?" onClose={() => setPending(null)}>
      <p>The file has {pending.goals.length} goals and {Object.keys(pending.log).length} days of ticks. This phone has {data?.goals.length} goals and {Object.keys(data?.log ?? {}).length} days of ticks, which will be replaced.</p>
      <p>If you’re unsure, cancel and export a backup first.</p>
      <div className="actions"><button className="btn danger" onClick={() => accept(pending)}>Replace</button><button className="btn" onClick={() => setPending(null)}>Cancel</button></div>
    </Dialog>}
  </>
}
