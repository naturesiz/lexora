import type { TFn } from '../i18n'
import { PROFILE_COLORS } from '../db/defaults'
import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Settings, Volume2, X } from 'lucide-react'
import type { Cefr } from '../content/schema'
import { speak, stopSpeaking, type Playback } from '../lib/speech'
import { useActiveProfile, useT } from '../state/hooks'
import { useApp } from '../state/app'
import { Art, Tile, type ArtName } from './art'

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?'
  return (
    <span className="avatar" style={{ width: size, height: size, background: color, fontSize: size * 0.38 }} aria-hidden>
      {initials}
    </span>
  )
}

export function LevelBadge({ level }: { level: Cefr | null | undefined }) {
  return <span className="badge badge-level" data-band={level?.[0]}>{level ?? '—'}</span>
}

export function ProgressBar({ value, thin, color, label }: { value: number; thin?: boolean; color?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div className={`progress${thin ? ' progress-thin' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      <span style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export function Ring({ value, size = 64, stroke = 6, color = 'var(--c-ink)', children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div style={{ position: 'relative', width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset var(--dur-slow) var(--ease-out)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }} className="ring-label">{children}</div>
    </div>
  )
}

export function Stat({ value, label, help, icon, color }: { value: ReactNode; label: string; help?: string; icon: ReactNode; color: string }) {
  return (
    <div className="stat-tiled" title={help}>
      <Tile color={color}>{icon}</Tile>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  )
}

export function EmptyState({ art = 'empty', title, children }: { art?: ArtName; title?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Art name={art} className="art-spot" />
      {title && <strong>{title}</strong>}
      {children}
    </div>
  )
}

export function NoData({ children }: { children?: ReactNode }) {
  const t = useT()
  return <div className="no-data">{children ?? t('common.notEnoughData')}</div>
}

export function PageHeader({ title, subtitle, actions, eyebrow, art }: { art?: ArtName; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className={art ? 'page-header has-art' : 'page-header'}>
      <div>
        {eyebrow && <div className="eyebrow" style={{ marginBottom: 8 }}>{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
        {art && actions && <div className="row wrap" style={{ marginTop: 'var(--space-4)' }}>{actions}</div>}
      </div>
      {art ? <Art name={art} className="header-art" /> : actions && <div className="row wrap">{actions}</div>}
    </header>
  )
}

/** Opens Settings over the current screen. */
export function SettingsButton({ className = 'icon-btn' }: { className?: string }) {
  const t = useT()
  const open = useApp(s => s.openSettings)
  return <button className={className} aria-label={t('nav.settings')} onClick={() => open(true)}><Settings /></button>
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}><span /></button>
}

export function Dialog({ open, onClose, title, children, page }: { open: boolean; onClose: () => void; title: string; children: ReactNode; page?: boolean }) {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [open])
  if (!open) return null
  return (
    <dialog className="overlay" ref={ref} aria-label={title} aria-modal="true"
      onCancel={e => { e.preventDefault(); onClose() }}
      onKeyDown={e => {
        e.stopPropagation()
        if (e.key !== 'Tab') return
        const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], [tabindex="0"]')]
          .filter(el => el.tabIndex >= 0 && el.getClientRects().length)
        const first = controls[0]
        const last = controls.at(-1)
        if (first && last && document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault()
          const target = e.shiftKey ? last : first
          target.focus()
        }
      }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={page ? 'dialog dialog-page' : 'dialog'}>
        {page
          ? <div className="dialog-head">
              <h2 className="page-title">{title}</h2>
              <button className="icon-btn" aria-label={t('common.close')} onClick={onClose}><X /></button>
            </div>
          : <h2 className="section-title">{title}</h2>}
        {children}
      </div>
    </dialog>
  )
}

const colors = ['blue', 'green', 'orange', 'purple', 'teal', 'amber', 'pink', 'grey'] as const

export function ProfileColors({ t, value, onChange }: { t: TFn; value: string; onChange: (color: string) => void }) {
  return (
    <div className="row wrap profile-colors" role="group" aria-label={t('onboard.color')}>
      {PROFILE_COLORS.map((color, i) => (
        <button key={color} type="button" aria-label={t(`color.${colors[i]!}`)} aria-pressed={color === value} onClick={() => onChange(color)}>
          <span style={{ background: color }}>{color === value && <Check aria-hidden />}</span>
        </button>
      ))}
    </div>
  )
}

export function ConfirmDialog({ open, title, body, confirmLabel, danger, onConfirm, onClose }: { open: boolean; title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="muted" style={{ marginBottom: 'var(--space-6)' }}>{body}</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</button>
      </div>
    </Dialog>
  )
}

export function useSpeaker(onState?: (state: Playback) => void) {
  const p = useActiveProfile()
  const [playing, setPlaying] = useState(false)
  useEffect(() => () => stopSpeaking(), [])
  const play = (text: string, rate?: number) => {
    speak(text, { accent: p?.settings.accent ?? 'en-GB', voiceURI: p?.settings.voiceURI, rate: rate ?? p?.settings.speechRate ?? 0.95, onState: state => {
      setPlaying(state === 'playing' || state === 'waiting')
      onState?.(state)
    } })
  }
  return { play, playing }
}

export function SpeakButton({ text, label, big, autoPlay, onState }: { onState?: (state: Playback) => void; text: string; label?: string; big?: boolean; autoPlay?: boolean }) {
  const t = useT()
  const { play, playing } = useSpeaker(onState)
  useEffect(() => { if (autoPlay) play(text) }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button type="button" className={big ? `audio-big${playing ? ' playing' : ''}` : `icon-btn${playing ? ' active' : ''}`}
      onClick={(e) => { e.stopPropagation(); play(text) }} aria-label={label ?? t('common.listen')} title={label ?? t('common.listen')}>
      <Volume2 />
    </button>
  )
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const dismiss = useApp((s) => s.dismissToast)
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} className="toast">
          <span>{x.text}</span>
          {x.action && <button onClick={() => { x.action?.run(); dismiss(x.id) }}>{x.action.label}</button>}
        </div>
      ))}
    </div>
  )
}

/** Renders "She was {reluctant} to…" with the target highlighted. */
export function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\{[^}]+\})/g)
  return <>{parts.map((p, i) => (p.startsWith('{') ? <mark key={i}>{p.slice(1, -1)}</mark> : <span key={i}>{p}</span>))}</>
}

/**
 * Small "Turkish" chip under an English sentence; tapping reveals the translation.
 * Hidden entirely when the profile turned translations off or no translation exists.
 */
export function TrReveal({ text, initiallyOpen }: { text?: string; initiallyOpen?: boolean }) {
  const t = useT()
  const p = useActiveProfile()
  const [open, setOpen] = useState(!!initiallyOpen)
  if (!text || p?.settings.showTranslations === false) return null
  return (
    <div className="tr-reveal">
      <button type="button" className="tr-chip" aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}>
        {open ? t('common.hideTr') : t('common.showTr')}
      </button>
      {open && <p className="tr-text" lang="tr">{text}</p>}
    </div>
  )
}
