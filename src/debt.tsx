import { useState } from 'react'
import { formatMonth, formatShort, monthOf } from './dates'
import { formatPence, looksLikeAccountNumber, overpayFirst, parsePounds, setBalance, totalOwed } from './logic'
import type { Debt } from './schema'
import { useData } from './store'
import { CheckRow, Dialog, newId } from './ui'

function DebtForm({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const { update, today } = useData()
  const [name, setName] = useState(debt?.name ?? '')
  const [balance, setBal] = useState(debt ? String(debt.balancePence / 100) : '')
  const [rate, setRate] = useState(debt ? String(debt.rate) : '')
  const [minimum, setMin] = useState(debt ? String(debt.minimumPence / 100) : '')
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  if (removing && debt) return (
    <Dialog title={`Remove ${debt.name}?`} onClose={onClose}>
      <p>This removes its balance history too. If you’ve paid it off, set the balance to £0 instead to keep the history.</p>
      <div className="actions"><button className="btn danger" onClick={() => { update(d => { d.debts = d.debts.filter(x => x.id !== debt.id) }); onClose() }}>Remove it</button><button className="btn" onClick={() => setRemoving(false)}>Keep it</button></div>
    </Dialog>
  )
  return (
    <Dialog title={debt ? 'Update debt' : 'Add a debt'} onClose={onClose}>
      <form onSubmit={e => {
        e.preventDefault()
        const b = parsePounds(balance), m = parsePounds(minimum || '0'), r = Number(rate)
        if (!name.trim()) return setError('Give it a nickname, such as “Store card”.')
        if (looksLikeAccountNumber(name)) return setError('That looks like an account number. Use a nickname instead.')
        if (b === null || m === null) return setError('Enter amounts in pounds, such as 1250.50.')
        if (!rate.trim() || !Number.isFinite(r) || r < 0 || r > 2000) return setError('Enter the yearly interest rate, such as 21.9.')
        update(d => {
          let x = d.debts.find(y => y.id === debt?.id)
          if (!x) { x = { id: newId(), name: '', balancePence: 0, rate: 0, minimumPence: 0, history: [], paidMonths: [] }; d.debts.push(x) }
          Object.assign(x, { name: name.trim(), rate: r, minimumPence: m })
          if (!debt || x.balancePence !== b) setBalance(x, today, b)
        })
        onClose()
      }}>
        <label className="field">Nickname<input value={name} onChange={e => setName(e.target.value)} autoComplete="off" maxLength={40} /></label>
        <p className="sub">No account numbers needed.</p>
        <label className="field">Balance (£)<input inputMode="decimal" value={balance} onChange={e => setBal(e.target.value)} /></label>
        <label className="field">Interest rate (% a year)<input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} /></label>
        <label className="field">Minimum payment a month (£)<input inputMode="decimal" value={minimum} onChange={e => setMin(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="btn primary">Save debt</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
        {debt && <button type="button" className="text-btn" onClick={() => setRemoving(true)}>Remove this debt</button>}
      </form>
    </Dialog>
  )
}

export function DebtPanel() {
  const { data, update, today } = useData()
  const [form, setForm] = useState<Debt | 'new' | null>(null)
  const first = overpayFirst(data.debts), month = monthOf(today)
  return (
    <section className="card">
      <h2>Total owed</h2>
      {data.debts.length > 0 ? <p className="big">{formatPence(totalOwed(data))}</p> : <p>Add each balance, rate and minimum payment. They stay on this phone.</p>}
      {first && <p className="callout">Once minimums are paid, put anything extra towards <b>{first.name}</b>. It has the highest rate, {first.rate}%.</p>}
      {data.debts.map(x => {
        const last = x.history.at(-1)
        return <div key={x.id} className="debt">
          <div className="debt-head"><div><b>{x.name}</b><span className="sub">{formatPence(x.balancePence)} at {x.rate}%{last && `, updated ${formatShort(last.date)}`}</span></div>
            <button className="btn small" aria-label={`Update ${x.name}`} onClick={() => setForm(x)}>Update</button></div>
          {x.balancePence > 0 ? <CheckRow done={x.paidMonths.includes(month)} title={`${formatMonth(today)} minimum paid`} sub={formatPence(x.minimumPence)}
            onToggle={() => update(d => { const y = d.debts.find(z => z.id === x.id)!; y.paidMonths = y.paidMonths.includes(month) ? y.paidMonths.filter(m => m !== month) : [...y.paidMonths, month] })} /> : <p>Paid off. Brilliant.</p>}
        </div>
      })}
      <button className="btn" onClick={() => setForm('new')}>Add a debt</button>
      {form && <DebtForm debt={form === 'new' ? null : form} onClose={() => setForm(null)} />}
    </section>
  )
}
