import { useEffect } from 'react'
import { downloadRecordings } from '../lib/recordings'
import type { Profile } from '../db/types'

/** Fetches the recordings in the background once the app has settled, so lessons sound the same offline. */
export function useRecordingDownload(p: Profile | null | undefined) {
  const accent = p?.settings.accent
  const device = !!p?.settings.voiceURI
  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    if (!accent || device || saveData) return
    const abort = new AbortController()
    const start = () => { if (navigator.onLine) void downloadRecordings(accent, abort.signal) }
    const timer = setTimeout(start, 8000)
    window.addEventListener('online', start)
    return () => {
      abort.abort()
      clearTimeout(timer)
      window.removeEventListener('online', start)
    }
  }, [accent, device])
}
