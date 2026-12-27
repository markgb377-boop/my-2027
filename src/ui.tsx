import { useEffect, useRef, useState, type ReactNode } from 'react'
import { parseStLb, toStLb } from './logic'

export const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
)

export function CheckRow({ done, onToggle, title, sub, children }: { done: boolean; onToggle: () => void; title: string; sub?: string; children?: ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} className="check" onClick={onToggle}>
      <span className="box"><Tick /></span>
      <span className="check-text"><span className="check-title">{title}</span>{sub && <span className="sub">{sub}</span>}</span>
      {children}
    </button>
  )
}

export function Meter({ label, text, done, target }: { label: string; text: string; done: number; target: number }) {
  return (
    <div className="meter">
      <div className="meter-head"><span>{label}</span><span className="sub">{text}</span></div>
      <div className="track" aria-hidden="true"><i style={{ width: `${Math.min(100, (done / target) * 100)}%` }} /></div>
    </div>
  )
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}>
      <h2>{title}</h2>{children}
    </dialog>
  )
}

export function WeightInput({ label, start, submit, onSave }: { label: string; start?: number | null; submit: string; onSave: (lb: number) => void }) {
  const init = start ? toStLb(start) : null
  const [st, setSt] = useState(init ? String(init.st) : '')
  const [lb, setLb] = useState('')
  const [error, setError] = useState('')
  return (
    <form className="weight" onSubmit={e => {
      e.preventDefault()
      const total = parseStLb(st, lb)
      if (total === null || !lb.trim()) return setError('Enter whole stones, then pounds from 0 to 13.9.')
      setError(''); onSave(total)
    }}>
      <fieldset>
        <legend>{label}</legend>
        <StLb st={st} lb={lb} setSt={setSt} setLb={setLb} hint={init ? String(init.lb) : ''} />
        <button className="btn">{submit}</button>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

export function StLb({ st, lb, setSt, setLb, hint = '' }: { st: string; lb: string; setSt: (s: string) => void; setLb: (s: string) => void; hint?: string }) {
  return <>
    <label className="unit"><input inputMode="numeric" value={st} onChange={e => setSt(e.target.value)} aria-label="Stones" /><span>st</span></label>
    <label className="unit"><input inputMode="decimal" value={lb} placeholder={hint} onChange={e => setLb(e.target.value)} aria-label="Pounds" /><span>lb</span></label>
  </>
}

export const newId = () => crypto.randomUUID()
