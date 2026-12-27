import { useEffect, useState } from 'react'
import { backupDue, snoozeDate } from '../backup'
import { addMonth, formatDay, formatShort, monthOf, relativeDays, weekDates } from '../dates'
import { activeGoal, courseFor, goalsReadyToResume, habitCount, habitsFor, isDone, latestWeighIn, lightWeek, minimumsLeft, nextDates, progressText, recentDays, recordWeight, toggleHabit, turnIndex, weighInDue } from '../logic'
import type { Task } from '../schema'
import { useData } from '../store'
import { CheckRow, WeightInput } from '../ui'
import { useExport } from '../useExport'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function Today() {
  const { data, today, update } = useData()
  const [picked, setPicked] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const { exportNow, message } = useExport()
  useEffect(() => setPicked(null), [today])
  const day = picked ?? today, isToday = day === today

  const light = lightWeek(data, day)
  const { due, met } = habitsFor(data, day, showAll)
  const course = courseFor(data, day, showAll)
  const key = nextDates(data, today)
  const debtGoal = data.goals.find(g => g.kind === 'debt' && !g.paused)
  const minimums = isToday && debtGoal ? minimumsLeft(data, day) : []
  const allDone = due.length > 0 && due.every(h => isDone(data, h.id, day))
  const toggleTask = (id: string) => update(d => { for (const w of d.course) for (const t of w.tasks) if (t.id === id) t.done = !t.done })
  const taskRow = (t: Task) => <CheckRow key={t.id} done={t.done} title={t.text} onToggle={() => toggleTask(t.id)} />

  return <>
    <header className="top"><h1>{isToday ? 'Today' : relativeDays(today, day) === 'yesterday' ? 'Yesterday' : 'Earlier'}</h1><p>{formatDay(day)}</p></header>

    <div className="strip" role="group" aria-label="Choose a day from the last week">
      {recentDays(today).map(d => <button key={d} aria-pressed={d === day} aria-label={formatDay(d)} onClick={() => setPicked(d === today ? null : d)}>
        <span>{LETTERS[weekDates(d).indexOf(d)]}</span><b>{Number(d.slice(8))}</b><i className={data.log[d]?.length ? 'on' : ''} /></button>)}
    </div>

    {light && <section className="callout light"><div><b>Light week until {formatShort(light.end)}</b><br />{showAll ? 'Showing everything.' : 'Just the essentials. The rest can wait.'}</div>
      <button className="btn small" onClick={() => setShowAll(!showAll)}>{showAll ? 'Essentials' : 'Show all'}</button></section>}

    <section className="card">
      <h2>Habits</h2>
      {due.map(h => {
        const goal = data.goals.find(g => g.id === h.goalId)
        const turn = goal?.alternate ? `${goal.alternate.names[turnIndex(goal.alternate.anchorWeek, day)]} to plan` : ''
        const text = progressText(h, habitCount(data, h, day))
        return <CheckRow key={h.id} done={isDone(data, h.id, day)} title={h.title} sub={turn ? `${text} · ${turn}` : text} onToggle={() => update(d => toggleHabit(d, h.id, day))}>
          {h.period === 'week' && h.target > 1 && <span className="dots" aria-hidden="true">{weekDates(day).map(x => <i key={x} className={isDone(data, h.id, x) ? 'on' : ''} />)}</span>}
        </CheckRow>
      })}
      {due.length === 0 && <p>Nothing to tick today. Enjoy the space.</p>}
      {allDone && <p className="cheer" role="status">That’s everything for {isToday ? 'today' : 'this day'}. Lovely work.</p>}
      {met.length > 0 && <p className="sub met">Already done: {met.map(h => h.title).join(', ')}</p>}
    </section>

    {isToday && weighInDue(data, day, showAll) && <section className="card"><h2>Weekly weigh-in</h2>
      <WeightInput key={String(latestWeighIn(data)?.lb)} label={data.health.weighIns.some(w => w.date === day) ? 'Saved for this week. Change it?' : 'Any day this week is fine'} start={latestWeighIn(data)?.lb} submit="Save" onSave={lb => update(d => recordWeight(d, day, lb))} /></section>}

    {isToday && (course.week || course.next || course.earlier.length > 0) && <section className="card">
      <h2>{course.week ? `Course week ${course.number} of ${course.total}` : 'Course'}</h2>
      {course.week?.note && <p className="sub">{course.week.note}</p>}
      {course.tasks.map(taskRow)}
      {!course.week && course.next && <p>Starts {relativeDays(today, course.next.start)}. First up: {course.next.tasks[0]?.text}</p>}
      {course.week && course.tasks.length > 0 && course.tasks.every(t => t.done) && <p className="cheer">This week’s course is done. Nicely done.</p>}
      {course.earlier.length > 0 && <details><summary>Pick up something from earlier weeks</summary>{course.earlier.map(taskRow)}</details>}
    </section>}

    {minimums.length > 0 && <a className="card link" href={`#/goals/${debtGoal!.id}`}><span><b>Debt minimums</b><span className="sub">{minimums.length} left to tick for {new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(monthOf(day) + '-01T00:00:00Z'))}</span></span><span aria-hidden="true">›</span></a>}

    {isToday && (key.now.length > 0 || key.next.length > 0) && <section className="card"><h2>Next key date</h2>
      {key.now.map(x => <p key={x.id} className="date"><b>{x.label}</b><span>On now, until {formatShort(x.end!)}</span></p>)}
      {key.next.map(x => <p key={x.id} className="date"><b>{x.label}</b><span>{formatShort(x.start)}{x.end && ` to ${formatShort(x.end)}`}, {relativeDays(today, x.start)}</span></p>)}
    </section>}

    <section className="card"><label className="field note"><span className="h2">One-line note</span>
      <input value={data.notes[day] ?? ''} maxLength={200} placeholder={isToday ? 'How was today?' : 'How was it?'} onChange={e => { const v = e.target.value; update(d => { if (v) d.notes[day] = v; else delete d.notes[day] }) }} /></label></section>

    {isToday && goalsReadyToResume(data, today).map(g => <section key={g.id} className="card"><h2>Ready to pick up {g.title}?</h2><p>It’s been resting. No rush either way.</p>
      <div className="actions"><button className="btn primary" onClick={() => update(d => { d.goals.find(x => x.id === g.id)!.paused = false })}>Resume</button>
        <button className="btn" onClick={() => update(d => { d.goals.find(x => x.id === g.id)!.resumeHint = addMonth(today) })}>Ask me in a month</button></div></section>)}

    {isToday && backupDue(data, today) && <section className="card"><h2>Weekly backup</h2><p>Save a copy so a lost phone doesn’t mean lost progress.</p>
      <div className="actions"><button className="btn primary" onClick={exportNow}>Export backup</button><button className="btn" onClick={() => update(d => { d.exportSnoozedUntil = snoozeDate(today) })}>Tomorrow</button></div></section>}
    {message && <p role="status" className="cheer">{message}</p>}
    {!data.habits.some(h => activeGoal(data, h.goalId)) && <p className="sub">All your goals are resting. Resume one from Goals whenever you like.</p>}
  </>
}
