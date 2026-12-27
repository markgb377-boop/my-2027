import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import * as db from './db'
import { todayISO } from './dates'
import type { Data } from './schema'

type Store = {
  data: Data | null
  loading: boolean
  problem: string | null
  today: string
  update: (change: (draft: Data) => void) => void
  replace: (d: Data) => void
  wipe: () => Promise<boolean>
}
const Ctx = createContext<Store | null>(null)
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('my-2027') : null
const SAVE_FAILED = 'Your last change couldn’t be saved. Free up some phone storage, then try again. Exporting a backup now keeps what you can see.'

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [problem, setProblem] = useState<string | null>(null)
  const [today, setToday] = useState(todayISO)
  const current = useRef<Data | null>(null)

  const show = (d: Data | null) => { current.current = d; setData(d) }

  useEffect(() => {
    const load = () => db.load().then(show)
      .catch(() => setProblem('Your saved data couldn’t be opened. Nothing has been deleted. Close the app and open it again.'))
      .finally(() => setLoading(false))
    load()
    // Keeps a second open tab in step.
    if (channel) channel.onmessage = load
    // The app can stay open overnight, so check the date whenever it comes back into view.
    const tick = () => setToday(todayISO())
    const timer = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const replace = useCallback((d: Data) => {
    show(d)
    db.save(d).then(() => { setProblem(null); channel?.postMessage('changed') }, () => setProblem(SAVE_FAILED))
  }, [])
  const update = useCallback((change: (draft: Data) => void) => {
    if (!current.current) return
    const draft = structuredClone(current.current)
    change(draft)
    replace(draft)
  }, [replace])
  const wipe = useCallback(async () => {
    try { await db.clear() } catch { setProblem('Your data couldn’t be deleted. Please try again.'); return false }
    show(null); setProblem(null); channel?.postMessage('changed')
    return true
  }, [])

  return <Ctx value={{ data, loading, problem, today, update, replace, wipe }}>{children}</Ctx>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider is missing')
  return s
}
/** For screens that only render once data is loaded. */
export function useData() {
  const s = useStore()
  if (!s.data) throw new Error('No data loaded')
  return { ...s, data: s.data }
}
