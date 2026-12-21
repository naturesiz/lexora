import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { getBackupRecord, snoozeBackup } from '../../db/backupRecord'
import type { Profile, WordState } from '../../db/types'
import { backupDue } from '../../engine/backupReminder'
import { DAY_MS } from '../../lib/date'
import { useApp } from '../../state/app'
import { useT } from '../../state/hooks'
import { saveBackupFile } from '../settings/saveBackupFile'

/** Everything lives on one device, so ask for a copy now and then. */
export function BackupReminder({ p, states }: { p: Profile; states: WordState[] }) {
  const t = useT()
  const record = useLiveQuery(() => getBackupRecord(p.id), [p.id])
  const [persisted, setPersisted] = useState<boolean>()
  useEffect(() => {
    // Without an answer assume the safer case: the data is not protected.
    void Promise.resolve(navigator.storage?.persisted?.()).then(x => setPersisted(!!x)).catch(() => setPersisted(false))
  }, [])
  const now = Date.now()
  if (!record || persisted === undefined || !backupDue({ states, now, persisted, ...record })) return null
  return (
    <section className="card stack-sm" aria-labelledby="backup-reminder">
      <h2 id="backup-reminder" className="section-title">{t('backup.title')}</h2>
      <p className="muted">{record.lastBackupAt
        ? t('backup.old', { n: Math.floor((now - record.lastBackupAt) / DAY_MS) }) : t('backup.never')} {t('backup.why')}</p>
      <div className="row wrap">
        <button className="btn btn-primary btn-sm" onClick={() => void saveBackupFile(p.id)
          .then(() => useApp.getState().toast(t('backup.saved')))
          .catch(() => useApp.getState().toast(t('backup.failed')))}><Download /> {t('backup.now')}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => void snoozeBackup(p.id)}>{t('backup.later')}</button>
      </div>
    </section>
  )
}
