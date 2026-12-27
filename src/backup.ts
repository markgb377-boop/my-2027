import { addDays, daysBetween, type ISODate } from './dates'
import { dataSchema, type Data } from './schema'

export const FORMAT_VERSION = 1

export function makeBackup(data: Data, today: ISODate): string {
  return JSON.stringify({ app: 'my-2027', version: FORMAT_VERSION, exportedAt: today, data }, null, 2)
}

export type Parsed = { ok: true; data: Data } | { ok: false; error: string }

/** Reads a backup or a seed file. Never throws, and never returns part of a file. */
export function parseFile(text: string, today: ISODate): Parsed {
  let raw: unknown
  try { raw = JSON.parse(text.replace(/^\uFEFF/, '')) } catch { return { ok: false, error: 'That file isn’t readable JSON. It may be incomplete, so try saving it again.' } }
  const file = raw as { app?: unknown; version?: unknown; data?: unknown } | null
  if (!file || typeof file !== 'object' || file.app !== 'my-2027' || typeof file.data !== 'object' || !file.data)
    return { ok: false, error: 'That doesn’t look like a My 2027 file.' }
  if (typeof file.version !== 'number' || file.version > FORMAT_VERSION)
    return { ok: false, error: 'This file came from a newer version of the app. Update the app, then try again.' }
  const result = dataSchema.safeParse(file.data)
  if (!result.success) {
    const issue = result.error.issues[0]
    return { ok: false, error: `Something in the file needs fixing at “${issue?.path.join(' › ') || 'top level'}”: ${issue?.message}.` }
  }
  return { ok: true, data: { ...result.data, createdAt: result.data.createdAt ?? today } }
}

/** Due seven days after the last export, or after first use if there hasn't been one. */
export function backupDue(d: Data, today: ISODate): boolean {
  if (d.exportSnoozedUntil && today < d.exportSnoozedUntil) return false
  const since = d.lastExport ?? d.createdAt
  return !!since && daysBetween(since, today) >= 7
}
export const snoozeDate = (today: ISODate) => addDays(today, 1)

/**
 * Opens the share sheet where it can (on iPhone: "Save to Files"), otherwise downloads.
 * Returns false if the person cancelled.
 */
export async function saveFile(name: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/json' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
