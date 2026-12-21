import { useState } from 'react'
import { db } from '../../db/db'
import { compareGrading, MIN_COMPARISONS } from '../../engine/gradeShadow'
import { useT } from '../../state/hooks'

/** Runs on request because it replays the whole review history. */
export function GradeShadow({ profileId }: { profileId: string }) {
  const t = useT()
  const [result, setResult] = useState<ReturnType<typeof compareGrading>>()
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const [attempts, logs] = await Promise.all([
        db.attempts.where('profileId').equals(profileId).toArray(),
        db.reviewLogs.where('profileId').equals(profileId).toArray(),
      ])
      setResult(compareGrading(attempts, logs))
    } finally { setBusy(false) }
  }
  return <section className="card stack" aria-labelledby="grade-shadow">
    <h2 id="grade-shadow" className="section-title">{t('shadow.title')}</h2>
    <p className="muted">{t('shadow.about')}</p>
    <div role="status">
      {result && (result.current === null
        ? t('shadow.few', { n: result.n, min: MIN_COMPARISONS })
        : <>
          <strong>{t('shadow.result', { current: result.current.toFixed(3), next: result.evidence.toFixed(3) })}</strong>
          <p className="muted">{t('shadow.read', { n: result.n })}</p>
        </>)}
    </div>
    <button className="btn btn-secondary" disabled={busy} onClick={() => void run()}>{t('shadow.run')}</button>
  </section>
}
