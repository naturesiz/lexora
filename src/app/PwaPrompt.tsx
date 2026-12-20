import { useEffect, useEffectEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { useApp } from '../state/app'
import { useT } from '../state/hooks'
import { applyUpdate, checkUpdates, safeToReload, startUpdates, useUpdates } from './updates'

export function PwaPrompt() {
  const t = useT()
  const { pathname } = useLocation()
  const toast = useApp(s => s.toast)
  const status = useUpdates(s => s.status)
  const onReady = useEffectEvent(() => toast(t('offline.ready')))
  useEffect(() => startUpdates(onReady), [])
  if (!safeToReload(pathname) || pathname === '/settings') return null
  if (status !== 'available' && status !== 'reloadNeeded') return null
  return (
    <div className="toast-wrap" role="status">
      <div className="toast">
        <span>{t(`update.${status}`)}</span>
        <button onClick={applyUpdate}>{t(status === 'available' ? 'update.reload' : 'error.reload')}</button>
      </div>
    </div>
  )
}

export function UpdateControls() {
  const t = useT()
  const { status, version, checked } = useUpdates()
  const apply = status === 'available' || status === 'reloadNeeded'
  const busy = status === 'checking' || status === 'applying'
  return (
    <div className="list-row" style={{ flexWrap: 'wrap' }}>
      <div className="grow" role="status">
        {status !== 'idle' && <div>{status === 'available' && version
          ? t('update.version', { version }) : t(`update.${status}`)}</div>}
        {checked && <div className="subtle">{t('update.checked', { time: new Date(checked).toLocaleString() })}</div>}
      </div>
      <button className="btn btn-secondary btn-sm" disabled={busy || status === 'unsupported'}
        onClick={apply ? applyUpdate : checkUpdates}>
        {t(status === 'reloadNeeded' ? 'error.reload' : apply ? 'update.reload' : 'update.check')}
      </button>
    </div>
  )
}
