import { useState } from 'react'
import { formatFull, formatShort, isValidDate } from '../dates'
import { ImportButton } from '../ImportButton'
import { useData } from '../store'
import { Dialog } from '../ui'
import { useExport } from '../useExport'

export function Settings() {
  const { data, update, wipe } = useData()
  const { exportNow, message } = useExport()
  const [imported, setImported] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [error, setError] = useState('')
  return <>
    <header className="top"><h1>Settings</h1></header>
    <section className="card"><h2>Backup</h2>
      <p>{data.lastExport ? `Last exported ${formatFull(data.lastExport)}.` : 'Not exported yet.'} On iPhone, choose “Save to Files”.</p>
      <div className="actions"><button className="btn primary" onClick={exportNow}>Export backup</button><ImportButton label="Import a file" onDone={() => setImported(true)} /></div>
      {message && <p role="status" className="sub">{message}</p>}
      {imported && <p role="status" className="cheer">Imported. Everything’s in place.</p>}
    </section>
    <section className="card"><h2>Light weeks</h2><p>Between these dates, Today shows only essentials.</p>
      <ul className="rows">{data.lightWeeks.map((r, i) => <li key={r.start + r.end + i}><span>{formatShort(r.start)} to {formatFull(r.end)}</span>
        <button className="text-btn" aria-label={`Remove light week starting ${formatShort(r.start)}`} onClick={() => update(d => { d.lightWeeks.splice(i, 1) })}>Remove</button></li>)}</ul>
      <form onSubmit={e => {
        e.preventDefault()
        if (!isValidDate(from) || !isValidDate(to)) return setError('Choose both dates.')
        if (to < from) return setError('The last day needs to be on or after the first.')
        update(d => { d.lightWeeks.push({ start: from, end: to }); d.lightWeeks.sort((a, b) => a.start.localeCompare(b.start)) })
        setFrom(''); setTo(''); setError('')
      }}>
        <div className="pair"><label className="field">First day<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label className="field">Last day<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn">Add light week</button>
      </form>
    </section>
    <section className="card"><h2>Your data</h2><p>Everything stays on this phone. The app has no account, tracking or server.</p>
      <button className="btn danger" onClick={() => setDeleting(true)}>Delete all data</button></section>
    {deleting && <Dialog title="Delete everything?" onClose={() => setDeleting(false)}>
      <p>This removes every goal, tick, note and balance from this phone. Only a backup file can bring them back.</p>
      <div className="actions"><button className="btn danger" onClick={async () => { if (!await wipe()) setDeleting(false) }}>Delete all</button><button className="btn" onClick={() => setDeleting(false)}>Keep my data</button></div>
    </Dialog>}
  </>
}
