import { useState } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CATEGORIES } from '../../content/constants'
import type { Category } from '../../content/schema'
import { PROFILE_COLORS } from '../../db/defaults'
import { createProfile } from '../../db/repo'
import type { UiLang } from '../../db/types'
import { makeT } from '../../i18n'
import { useApp } from '../../state/app'
import { Avatar, Segmented } from '../../components/ui'

export function OnboardingScreen() {
  const navigate = useNavigate()
  const setActive = useApp((s) => s.setActiveProfile)
  const [lang, setLang] = useState<UiLang>(navigator.language?.startsWith('tr') ? 'tr' : 'en')
  const t = makeT(lang)
  const [name, setName] = useState('')
  const [color, setColor] = useState(PROFILE_COLORS[Math.floor(Math.random() * PROFILE_COLORS.length)] as string)
  const [learningMode, setLearningMode] = useState<'adaptive' | 'nature'>('adaptive')
  const [minutes, setMinutes] = useState(15)
  const [focus, setFocus] = useState<Category[]>(['general', 'daily'])
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!name.trim() || busy) return
    setBusy(true)
    const p = await createProfile(name, color, { uiLang: lang, dailyMinutes: minutes, learningMode, focusCategories: focus })
    setActive(p.id)
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="session">
      <div className="session-bar"><button className="icon-btn" onClick={() => navigate('/profiles')} aria-label={t('common.back')}><ArrowLeft /></button></div>
      <form className="page page-narrow rise-in" style={{ width: '100%', paddingTop: 'var(--space-6)' }} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <div className="row" style={{ gap: 'var(--space-4)' }}>
          <Avatar name={name || '?'} color={color} size={56} />
          <h1 className="page-title">{t('onboard.title')}</h1>
        </div>
        <div className="card stack">
          <label className="field">
            <span className="field-label">{t('onboard.name')}</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('onboard.namePh')} maxLength={40} autoFocus required />
          </label>
          <div className="field">
            <span className="field-label">{t('onboard.color')}</span>
            <div className="row wrap">
              {PROFILE_COLORS.map((c) => (
                <button key={c} type="button" aria-label={c} aria-pressed={c === color} onClick={() => setColor(c)}
                  style={{ width: 32, height: 32, borderRadius: 999, background: c, border: 0, display: 'grid', placeItems: 'center', color: '#fff', outline: c === color ? '2px solid var(--c-ink)' : undefined, outlineOffset: 2 }}>
                  {c === color && <Check size={16} />}
                </button>
              ))}
            </div>
          </div>
          <div className="row-between wrap">
            <span className="field-label">{t('onboard.lang')}</span>
            <Segmented value={lang} onChange={setLang} options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]} />
          </div>
          <div className="row-between wrap">
            <span className="field-label">{t('onboard.goal')}</span>
            <Segmented label={t('method.title')} value={learningMode} onChange={setLearningMode}
              options={[{ value: 'adaptive', label: t('method.adaptive') }, { value: 'nature', label: t('method.nature') }]} />
            <small className="muted">{t(learningMode === 'nature' ? 'method.natureHelp' : 'method.adaptiveHelp')}</small>
            <span className="field-label">{t('onboard.goal')}</span>
            <Segmented value={minutes} onChange={setMinutes} options={[5, 10, 15, 30].map((m) => ({ value: m, label: `${m} ${t('common.min')}` }))} />
          </div>
        </div>
        <div className="card stack-sm">
          <span className="field-label">{t('onboard.focus')}</span>
          <span className="subtle" style={{ fontSize: 'var(--text-sm)' }}>{t('onboard.focusHint')}</span>
          <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
            {CATEGORIES.filter((c) => c !== 'grammar').map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={focus.includes(c)}
                onClick={() => setFocus((f) => (f.includes(c) ? f.filter((x) => x !== c) : [...f, c]))}>{t(`cat.${c}`)}</button>
            ))}
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!name.trim() || busy}>{t('onboard.create')}</button>
      </form>
    </div>
  )
}
