import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { WeightSetup } from './health'
import { GoalDetail, Goals } from './screens/Goals'
import { Settings } from './screens/Settings'
import { Today } from './screens/Today'
import { Welcome } from './screens/Welcome'
import { useStore } from './store'

const TABS = [
  ['today', 'Today', 'M5 12.5l4.5 4.5L19 7.5'],
  ['goals', 'Goals', 'M12 3v18M12 4h7l-2 4 2 4h-7'],
  ['settings', 'Settings', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5'],
] as const

const parts = () => location.hash.replace(/^#\/?/, '').split('/')

export function App() {
  const { data, loading, problem } = useStore()
  const [route, setRoute] = useState(parts)
  const [setup, setSetup] = useState(false)
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null)

  useEffect(() => {
    const go = () => { setRoute(parts()); scrollTo(0, 0) }
    addEventListener('hashchange', go)
    const apply = registerSW({ onNeedRefresh: () => setApplyUpdate(() => () => void apply(true)) })
    return () => removeEventListener('hashchange', go)
  }, [])

  if (loading) return null
  const alert = problem && <p className="callout warn" role="alert">{problem}</p>
  if (!data) return problem ? <main className="welcome">{alert}</main>
    : <Welcome onImported={d => { location.hash = '#/today'; setSetup(d.goals.some(g => g.kind === 'weight' && !g.paused) && d.health.startLb === null) }} />
  if (setup) return <main className="setup"><header className="top"><h1>One quick thing</h1><p>Your weights stay on this phone. You can change them later in Goals.</p></header>
    <section className="card"><WeightSetup onDone={() => setSetup(false)} skip="Do this later" /></section></main>

  const [tab, id] = route
  const goal = tab === 'goals' && id ? data.goals.find(g => g.id === decodeURIComponent(id)) : undefined
  const current = tab === 'goals' || tab === 'settings' ? tab : 'today'
  return <>
    <main>
      {alert}
      {applyUpdate && <section className="callout light"><b>An update is ready.</b><button className="btn small" onClick={applyUpdate}>Update</button></section>}
      {goal ? <GoalDetail key={goal.id} goal={goal} /> : current === 'goals' ? <Goals /> : current === 'settings' ? <Settings /> : <Today />}
    </main>
    <nav aria-label="Main">{TABS.map(([key, label, path]) => <a key={key} href={`#/${key}`} aria-current={key === current ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>{label}</a>)}</nav>
  </>
}
