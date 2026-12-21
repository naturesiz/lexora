import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { ProgressBar, ConfirmDialog, SettingsButton } from '../../components/ui'
import { useT } from '../../state/hooks'

/** Distraction-free frame for learning sessions: close, progress, content. No navigation chrome. */
export function SessionFrame({ progress, count, children, footer, confirmExit = true, exitTo = '/' }: {
  progress: number; count?: string; children: ReactNode; footer?: ReactNode; confirmExit?: boolean; exitTo?: string
}) {
  const t = useT()
  const navigate = useNavigate()
  const [ask, setAsk] = useState(false)
  return (
    <div className="session">
      <div className="session-bar">
        <button className="icon-btn" aria-label={t('session.exit')} onClick={() => (confirmExit ? setAsk(true) : navigate(exitTo))}><X /></button>
        <ProgressBar value={progress} label={count} />
        <span className="session-count">{count}</span>
        <SettingsButton />
      </div>
      <div className="session-stage">{children}</div>
      {footer && <div className="session-footer">{footer}</div>}
      <ConfirmDialog open={ask} onClose={() => setAsk(false)} title={t('session.exit')} body={t('session.exitConfirm')} confirmLabel={t('session.exit')} onConfirm={() => navigate(exitTo)} />
    </div>
  )
}

export function SessionSummary({ title, lines, children, to = '/' }: { title: string; lines: string[]; children?: ReactNode; to?: string }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <div className="session" style={{ justifyContent: 'center' }}>
      <div className="page page-narrow rise-in" style={{ width: '100%' }}>
        <div className="summary-hero">
          <span className="avatar" style={{ width: 56, height: 56, background: 'var(--c-success-soft)', color: 'var(--c-success)' }}>✓</span>
          <h1 className="page-title">{title}</h1>
          {lines.map((l) => <p key={l} className="muted">{l}</p>)}
        </div>
        {children}
        <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate(to, { replace: true })} autoFocus>{t('session.backHome')}</button>
      </div>
    </div>
  )
}
