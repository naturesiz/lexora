import { Component, type ReactNode } from 'react'
import { makeT } from '../i18n'

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null }
  static getDerivedStateFromError(error: Error): State { return { error } }
  override componentDidCatch(error: Error) { console.error('[LEXORA]', error) }
  override render() {
    if (!this.state.error) return this.props.children
    const t = makeT(navigator.language?.startsWith('tr') ? 'tr' : 'en')
    return (
      <div className="session" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 16 }}>
        <h1 className="page-title">{t('error.title')}</h1>
        <p className="muted">{t('error.body')}</p>
        <pre className="subtle" style={{ fontSize: 12, maxWidth: 560, whiteSpace: 'pre-wrap' }}>{this.state.error.message}</pre>
        <button className="btn btn-primary" onClick={() => location.reload()}>{t('error.reload')}</button>
      </div>
    )
  }
}
