import { useState } from 'react'
import { formatFull, formatShort, isValidDate } from './dates'
import { formatStLb, inMaintenance, isTooFast, latestWeighIn, parseStLb, recordWeight, toStLb, weeklyRate } from './logic'
import { useData } from './store'
import { StLb, WeightInput } from './ui'

function PaceNote({ rate, date }: { rate: number | null; date: string }) {
  if (rate === null || rate === 0) return null
  const perWeek = `about ${(Math.ceil(rate * 10 - 1e-9) / 10).toFixed(1)} lb a week`
  return isTooFast(rate)
    ? <p className="callout warn" role="status"><b>That’s a fast pace.</b> Reaching this by {formatShort(date)} needs {perWeek}. Up to 2 lb a week is steadier, so a later date or a gentler target would help.</p>
    : <p className="callout" role="status">That’s {perWeek}, within the 2 lb a week guide.</p>
}

export function WeightSetup({ onDone, skip }: { onDone: () => void; skip?: string }) {
  const { data, update, today } = useData()
  const h = data.health
  const a = h.startLb ? toStLb(h.startLb) : null, b = h.targetLb ? toStLb(h.targetLb) : null
  const [s, setS] = useState([a ? String(a.st) : '', a ? String(a.lb) : ''] as [string, string])
  const [t, setT] = useState([b ? String(b.st) : '', b ? String(b.lb) : ''] as [string, string])
  const [date, setDate] = useState(h.targetDate ?? '')
  const [error, setError] = useState('')
  const start = parseStLb(...s), target = parseStLb(...t)
  // Once weigh-ins exist, pace is judged from where things stand now.
  const from = h.startLb && start === h.startLb ? latestWeighIn(data)?.lb ?? start : start
  return (
    <form onSubmit={e => {
      e.preventDefault()
      if (start === null || target === null) return setError('Enter both weights as whole stones, then pounds from 0 to 13.9.')
      if (!isValidDate(date)) return setError('Choose a target date.')
      update(d => {
        const first = d.health.startLb === null
        Object.assign(d.health, { startLb: start, targetLb: target, targetDate: date })
        if (first && !d.health.weighIns.length) recordWeight(d, today, start)
      })
      onDone()
    }}>
      <fieldset className="field"><legend>Start weight</legend><StLb st={s[0]} lb={s[1]} setSt={v => setS([v, s[1]])} setLb={v => setS([s[0], v])} /></fieldset>
      <fieldset className="field"><legend>Target weight</legend><StLb st={t[0]} lb={t[1]} setSt={v => setT([v, t[1]])} setLb={v => setT([t[0], v])} /></fieldset>
      <label className="field">Target date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {from !== null && target !== null && isValidDate(date) && <PaceNote rate={weeklyRate(from, target, today, date)} date={date} />}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button className="btn primary">Save weights</button><button type="button" className="btn" onClick={onDone}>{skip ?? 'Cancel'}</button></div>
    </form>
  )
}

export function HealthPanel() {
  const { data, update, today } = useData()
  const [editing, setEditing] = useState(false)
  const h = data.health, last = latestWeighIn(data)
  if (editing || h.startLb === null)
    return <section className="card"><h2>Weight</h2>{editing
      ? <WeightSetup onDone={() => setEditing(false)} />
      : <><p>Add your start and target weight when you’re ready. They stay on this phone.</p><button className="btn primary" onClick={() => setEditing(true)}>Add weights</button></>}</section>
  const maintaining = inMaintenance(data, today)
  const change = last ? Math.round((last.lb - h.startLb) * 10) / 10 : 0
  return (
    <section className="card">
      <h2>{maintaining ? 'Maintenance' : 'Weight'}</h2>
      {maintaining && <p>Activity comes first now. Weigh in only if it’s useful to you.</p>}
      <dl className="stats">
        <div><dt>Latest</dt><dd>{last ? formatStLb(last.lb) : 'None yet'}</dd></div>
        <div><dt>Since start</dt><dd>{change === 0 ? 'Level' : `${change < 0 ? 'Down' : 'Up'} ${Math.abs(change)} lb`}</dd></div>
        {h.targetLb && <div><dt>Target</dt><dd>{formatStLb(h.targetLb)}</dd></div>}
        {h.targetDate && <div><dt>By</dt><dd>{formatShort(h.targetDate)}</dd></div>}
      </dl>
      {!maintaining && last && h.targetLb && h.targetDate && <PaceNote rate={weeklyRate(last.lb, h.targetLb, today, h.targetDate)} date={h.targetDate} />}
      <WeightInput key={last?.date + String(last?.lb)} label={maintaining ? 'Weigh-in (optional)' : 'Weigh in today'} start={last?.lb} submit="Save" onSave={lb => update(d => recordWeight(d, today, lb))} />
      {h.weighIns.length > 0 && <details><summary>All weigh-ins ({h.weighIns.length})</summary><ul className="rows">
        {[...h.weighIns].reverse().map(w => <li key={w.date}><span>{formatFull(w.date)}</span><span>{formatStLb(w.lb)}</span>
          <button className="text-btn" aria-label={`Remove weigh-in from ${formatFull(w.date)}`} onClick={() => update(d => { d.health.weighIns = d.health.weighIns.filter(x => x.date !== w.date) })}>Remove</button></li>)}
      </ul></details>}
      <button className="text-btn" onClick={() => setEditing(true)}>Change target or date</button>
    </section>
  )
}
