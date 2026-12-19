import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui'
import { importBackup, parseBackup, previewBackup, type BackupFile, type ImportReport } from '../../db/backup'
import { useApp } from '../../state/app'
import { useT } from '../../state/hooks'

// Warn before allocating a large JSON string on mobile. Valid large exports remain restorable.
const LARGE_FILE_BYTES = 32 * 1024 * 1024

export function RestoreBackup() {
  const t = useT()
  const toast = useApp(s => s.toast)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ data: BackupFile; report: ImportReport } | null>(null)

  async function inspect(file: File) {
    if (file.size > LARGE_FILE_BYTES && !window.confirm(t('settings.largeBackup'))) return
    setBusy(true)
    try {
      const result = parseBackup(await file.text())
      if (!result.ok) {
        toast(t(result.error === 'unsupported-version' ? 'settings.backupVersion' : 'settings.restoreError'))
        return
      }
      setPreview({ data: result.data, report: await previewBackup(result.data) })
    } catch {
      toast(t('settings.restoreFailed'))
    } finally {
      setBusy(false)
    }
  }

  async function restore(data: BackupFile) {
    setBusy(true)
    try {
      const rep = await importBackup(data)
      toast(t('settings.restored', { n: rep.written, m: rep.skipped }))
    } catch {
      toast(t('settings.restoreFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button className="btn btn-secondary btn-sm" disabled={busy || !!preview} onClick={() => fileRef.current?.click()}>
        <Upload /> {busy ? t('settings.processingBackup') : 'JSON'}
      </button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void inspect(file)
      }} />
      {preview && <ConfirmDialog open onClose={() => setPreview(null)} title={t('settings.restore')}
        body={t('settings.restorePreview', {
          names: preview.data.profiles.map(p => p.name).join(', '),
          n: preview.report.written, m: preview.report.skipped,
        })}
        confirmLabel={t('settings.restore')} onConfirm={() => void restore(preview.data)} />}
    </>
  )
}
