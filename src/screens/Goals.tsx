import { useState } from 'react'
import { formatShort, isValidDate } from '../dates'
import { DebtPanel } from '../debt'
import { HealthPanel } from '../health'
import { formatPence, goalBars, habitCount, latestWeighIn, nextAction, formatStLb, parsePounds, toggleHabit, totalOwed, turnIndex } from '../logic'
import type { Goal, GoalList } from '../schema'
import { useData } from '../store'
import { CheckRow, Meter, newId } from '../ui'

export function Goals() {
  const { data, today, update } = useData()
  const active = data.goals.filter(g => !g.paused), resting = data.goals.filter(g => g.paused)
  return <>
    <header className="top"><h1>Goals</h1><p>{active.length} active{resting.length > 0 && `, ${resting.length} resting`}</p></header>
    {active.map(g => {
      const last = g.kind === 'weight' ? latestWeighIn(data) : null
      return <a key={g.id} className="card goal" href={`#/goals/${g.id}`}>
        <h2><span aria-hidden="true">{g.icon}</span> {g.title}</h2>
        {goalBars(data, g, today).map(b => <Meter key={b.label} {...b} />)}
        {last && <p className="sub">Latest weigh-in: {formatStLb(last.lb)}</p>}
        {g.kind === 'debt' && data.debts.length > 0 && <p className="sub">Total owed: {formatPence(totalOwed(data))}</p>}
        <p className="next"><span>Next</span>{nextAction(data, g, today)}</p>
      </a>
    })}
    {resting.length > 0 && <><h2 className="section">Resting</h2>{resting.map(g => <div key={g.id} className="card resting">
      <a href={`#/goals/${g.id}`}><b><span aria-hidden="true">{g.icon}</span> {g.title}</b><span className="sub">{g.resumeHint && g.resumeHint > today ? `I’ll ask again on ${formatShort(g.resumeHint)}` : 'Ready when you are'}</span></a>
      <button className="btn small" aria-label={`Resume ${g.title}`} onClick={() => update(d => { d.goals.find(x => x.id === g.id)!.paused = false })}>Resume</button></div>)}</>}
  </>
}

export function GoalDetail({ goal: g }: { goal: Goal }) {
  const { data, today, update } = useData()
  const change = (fn: (g: Goal) => void) => update(d => fn(d.goals.find(x => x.id === g.id)!))
  const bars = goalBars(data, g, today)
  const turn = g.alternate && turnIndex(g.alternate.anchorWeek, today)
  return <>
    <header className="top"><a className="back" href="#/goals">‹ Goals</a><h1><span aria-hidden="true">{g.icon}</span> {g.title}</h1>{g.summary && <p>{g.summary}</p>}</header>
    {g.paused && <section className="callout light"><div><b>This goal is resting.</b><br />It’s hidden from Today until you resume it.</div></section>}
    <section className="card">
      {bars.map(b => <Meter key={b.label} {...b} />)}
      <label className="field">Next action<input value={g.nextAction} maxLength={200} placeholder={nextAction(data, { ...g, nextAction: '' }, today)} onChange={e => change(x => { x.nextAction = e.target.value })} /></label>
      {g.nextAction && <button className="text-btn" onClick={() => change(x => { x.nextAction = '' })}>Done, clear it</button>}
    </section>
    {g.alternate && <section className="card row"><div><b>This week: {g.alternate.names[turn!]} to plan</b><span className="sub">Next week: {g.alternate.names[turn ? 0 : 1]}</span></div>
      <button className="btn small" onClick={() => change(x => { x.alternate!.names.reverse() })}>Swap</button></section>}
    {g.kind === 'weight' && <HealthPanel />}
    {g.kind === 'debt' && <DebtPanel />}
    {g.showBudget && <Budget goal={g} change={change} />}
    {g.lists.map(l => <ListPanel key={l.id} list={l} goalId={g.id} />)}
    <button className="btn wide" onClick={() => change(x => { x.paused = !x.paused; if (x.paused) x.resumeHint = null })}>{g.paused ? 'Resume this goal' : 'Pause this goal'}</button>
  </>
}

function Budget({ goal: g, change }: { goal: Goal; change: (fn: (g: Goal) => void) => void }) {
  const [text, setText] = useState(g.budgetPence === null ? '' : String(g.budgetPence / 100))
  const [error, setError] = useState(false)
  const ideas = g.lists.filter(l => l.costed).flatMap(l => l.items).reduce((n, i) => n + (i.costPence ?? 0), 0)
  return <section className="card"><h2>Budget</h2>
    {g.budgetPence !== null && <p>Ideas so far come to {formatPence(ideas)} of {formatPence(g.budgetPence)}.</p>}
    <form className="add" onSubmit={e => { e.preventDefault(); const p = parsePounds(text); setError(text.trim() !== '' && p === null); if (!text.trim() || p !== null) change(x => { x.budgetPence = p }) }}>
      <input aria-label="Budget in pounds" inputMode="decimal" placeholder="Total budget (£)" value={text} onChange={e => setText(e.target.value)} /><button className="btn">Save</button></form>
    {error && <p className="error" role="alert">Enter an amount in pounds, such as 1200.</p>}
  </section>
}

function ListPanel({ list: l, goalId }: { list: GoalList; goalId: string }) {
  const { data, today, update } = useData()
  const [text, setText] = useState(''), [date, setDate] = useState(''), [cost, setCost] = useState(''), [error, setError] = useState('')
  const change = (fn: (l: GoalList) => void) => update(d => fn(d.goals.find(g => g.id === goalId)!.lists.find(x => x.id === l.id)!))
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setError('Type something to add first.')
    const pence = cost.trim() ? parsePounds(cost) : null
    if (cost.trim() && pence === null) return setError('Enter the cost in pounds, such as 450.')
    update(d => {
      d.goals.find(g => g.id === goalId)!.lists.find(x => x.id === l.id)!.items.push({ id: newId(), text: text.trim(), done: false, date: isValidDate(date) ? date : null, costPence: pence })
      const h = data.habits.find(x => x.id === l.ticksHabitId)
      if (h && habitCount(d, h, today) < h.target) toggleHabit(d, h.id, today)
    })
    setText(''); setDate(''); setCost(''); setError('')
  }
  return <section className="card"><h2>{l.title}</h2>
    {l.items.length === 0 && <p className="sub">Nothing here yet.</p>}
    <ul className="rows">{l.items.map(i => {
      const sub = [i.date && formatShort(i.date), i.costPence !== null && formatPence(i.costPence)].filter(Boolean).join(', ')
      return <li key={i.id}>{l.tickable ? <CheckRow done={i.done} title={i.text} onToggle={() => change(x => { const y = x.items.find(z => z.id === i.id)!; y.done = !y.done })} />
        : <span>{i.text}{sub && <span className="sub">{sub}</span>}</span>}
        <button className="text-btn" aria-label={`Remove ${i.text}`} onClick={() => change(x => { x.items = x.items.filter(z => z.id !== i.id) })}>Remove</button></li>
    })}</ul>
    <form className="add" onSubmit={add}>
      <input aria-label={l.placeholder} placeholder={l.placeholder} value={text} maxLength={200} onChange={e => setText(e.target.value)} />
      {l.dated && <label className="field inline">Event date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
      {l.costed && <input aria-label="Rough cost in pounds" inputMode="decimal" placeholder="Rough cost (£)" value={cost} onChange={e => setCost(e.target.value)} />}
      <button className="btn">Add</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
  </section>
}
