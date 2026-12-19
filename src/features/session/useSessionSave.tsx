import { useCallback, useRef, useState } from 'react'
import { useT } from '../../state/hooks'

type Save = () => Promise<void>

/** A write stays pending until it succeeds or the learner explicitly leaves. */
export function useSessionSave() {
  const t = useT()
  const pending = useRef<Save | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle')
  const run = useCallback(async (action: Save) => {
    if (pending.current) return
    pending.current = action
    setStatus('saving')
    try {
      await action()
      pending.current = null
      setStatus('idle')
    } catch {
      setStatus('failed')
    }
  }, [])
  const retry = () => {
    const action = pending.current
    if (!action || status !== 'failed') return
    pending.current = null
    void run(action)
  }
  const notice = status === 'failed' ? (
    <div className="stack" role="alert">
      <p>{t('session.saveFailed')}</p>
      <button className="btn btn-primary" onClick={retry}>{t('session.retrySave')}</button>
    </div>
  ) : null
  return { run, notice, blocked: status !== 'idle' }
}
