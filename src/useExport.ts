import { useState } from 'react'
import { makeBackup, saveFile } from './backup'
import { useData } from './store'

export function useExport() {
  const { data, today, update } = useData()
  const [message, setMessage] = useState('')
  const exportNow = async () => {
    const backup = makeBackup({ ...data, lastExport: today, exportSnoozedUntil: null }, today)
    try {
      if (await saveFile(`my-2027-backup-${today}.json`, backup)) {
        update(d => { d.lastExport = today; d.exportSnoozedUntil = null })
        setMessage('Backup exported. Keep it somewhere private, as it isn’t encrypted.')
      } else setMessage('Export cancelled. Your data is still on this phone.')
    } catch { setMessage('The export didn’t work. Please try again.') }
  }
  return { exportNow, message }
}
