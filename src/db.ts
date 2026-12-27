import { dataSchema, type Data } from './schema'

const NAME = 'my-2027', STORE = 'state', KEY = 'data'
let conn: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  conn ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => {
      req.result.onclose = () => { conn = null }
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  }).catch(e => { conn = null; throw e })
  return conn
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const attempt = async () => {
    const db = await open()
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = op(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  }
  // iOS can drop the database connection while an app is in the background: reconnect once.
  try { return await attempt() } catch { conn = null; return attempt() }
}

export async function load(): Promise<Data | null> {
  const raw = await run('readonly', s => s.get(KEY))
  return raw === undefined ? null : dataSchema.parse(raw)
}

// Writes are queued so an older save can never land on top of a newer one.
let queue: Promise<unknown> = Promise.resolve()
const enqueue = <T,>(fn: () => Promise<T>) => {
  const next = queue.then(fn, fn)
  queue = next.catch(() => {})
  return next
}
export const save = (d: Data) => enqueue(() => run('readwrite', s => s.put(d, KEY)))
export const clear = () => enqueue(() => run('readwrite', s => s.clear()))
