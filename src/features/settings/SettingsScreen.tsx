import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Upload, Smartphone, Volume2 } from 'lucide-react'
import { content } from '../../content'
import { CATEGORIES, type Category } from '../../content/schema'
import { backupFileName, exportBackup, importBackup, parseBackup } from '../../db/backup'
import { PROFILE_COLORS } from '../../db/defaults'
import { clearProfileData, deleteProfile, updateProfile } from '../../db/repo'
import type { ProfileSettings } from '../../db/types'
import { ConfirmDialog, PageHeader, Segmented, Switch } from '../../components/ui'
import { downloadText } from '../../lib/download'
import { hasEnglishVoice, rankedVoices, speak, speechSupported } from '../../lib/speech'
import { useApp } from '../../state/app'
import { useProfile, useT } from '../../state/hooks'

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void> }
let deferredInstall: BeforeInstallPromptEvent | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e as BeforeInstallPromptEvent })
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="list-row" style={{ flexWrap: 'wrap' }}>
      <div className="grow" style={{ minWidth: 180 }}>
        <div style={{ fontWeight: 520 }}>{label}</div>
        {hint && <div className="subtle" style={{ fontSize: 'var(--text-xs)', marginTop: 2 }}>{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card" style={{ paddingTop: 'var(--space-4)', paddingBottom: 'var(--space-2)' }}>
      <h2 className="eyebrow" style={{ marginBottom: 'var(--space-2)' }}>{title}</h2>
      <div className="list">{children}</div>
    </section>
  )
}

export default function SettingsScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const toast = useApp((s) => s.toast)
  const setActive = useApp((s) => s.setActiveProfile)
  const s = p.settings
  const set = (patch: Partial<ProfileSettings>) => void updateProfile(p.id, { settings: patch })
  const [name, setName] = useState(p.name)
  const [confirm, setConfirm] = useState<'reset' | 'delete' | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [swActive, setSwActive] = useState(false)
  const [voice, setVoice] = useState(true)
  const [voiceList, setVoiceList] = useState<SpeechSynthesisVoice[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false))
    setSwActive(!!navigator.serviceWorker?.controller)
    const load = () => { setVoice(speechSupported() && hasEnglishVoice()); setVoiceList(rankedVoices(p.settings.accent)) }
    setTimeout(load, 400)
    if (speechSupported()) speechSynthesis.addEventListener?.('voiceschanged', load)
    return () => { if (speechSupported()) speechSynthesis.removeEventListener?.('voiceschanged', load) }
  }, [p.settings.accent])

  const restore = async (file: File) => {
    const parsed = parseBackup(await file.text())
    if (!parsed.ok) { toast(t('settings.restoreError')); return }
    const rep = await importBackup(parsed.data)
    toast(t('settings.restored', { n: rep.written, m: rep.skipped }))
  }

  return (
    <div className="page page-narrow rise-in">
      <PageHeader title={t('settings.title')} />

      <Section title={t('settings.profile')}>
        <Row label={t('onboard.name')}>
          <input className="input" style={{ maxWidth: 240 }} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== p.name && void updateProfile(p.id, { name: name.trim() })} />
        </Row>
        <Row label={t('onboard.color')}>
          <div className="row" style={{ gap: 6 }}>
            {PROFILE_COLORS.map((c) => <button key={c} aria-label={c} aria-pressed={c === p.color} onClick={() => void updateProfile(p.id, { color: c })} style={{ width: 24, height: 24, borderRadius: 99, border: 0, background: c, outline: c === p.color ? '2px solid var(--c-ink)' : undefined, outlineOffset: 2 }} />)}
          </div>
        </Row>
        <Row label={t('nav.switchProfile')}><button className="btn btn-secondary btn-sm" onClick={() => { setActive(null); navigate('/profiles') }}>{t('nav.switchProfile')}</button></Row>
      </Section>

      <Section title={t('settings.learning')}>
        <Row label={t('settings.dailyMinutes')}><Segmented value={s.dailyMinutes} onChange={(v) => set({ dailyMinutes: v })} options={[5, 10, 15, 20, 30, 45].map((m) => ({ value: m, label: `${m}` }))} /></Row>
        <Row label={t('settings.newWords')}><Segmented value={s.newWordsPerDay} onChange={(v) => set({ newWordsPerDay: v })} options={[3, 5, 8, 12, 20].map((m) => ({ value: m, label: `${m}` }))} /></Row>
        <Row label={t('onboard.focus')}>
          <div className="row wrap" style={{ gap: 6 }}>
            {CATEGORIES.filter((c) => c !== 'grammar').map((c: Category) => (
              <button key={c} className="chip" aria-pressed={s.focusCategories.includes(c)} onClick={() => set({ focusCategories: s.focusCategories.includes(c) ? s.focusCategories.filter((x) => x !== c) : [...s.focusCategories, c] })}>{t(`cat.${c}`)}</button>
            ))}
          </div>
        </Row>
        <Row label={t('placement.title')} hint={p.level.overall ? `${p.level.overall} · ${t(`level.${p.level.overall}`)}` : t('today.levelUnknown')}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/placement')}>{p.placementAt ? t('placement.retake') : t('onboard.takeTest')}</button>
        </Row>
      </Section>

      <Section title={t('settings.appearance')}>
        <Row label={t('settings.uiLang')}><Segmented value={s.uiLang} onChange={(v) => set({ uiLang: v })} options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]} /></Row>
        <Row label={t('settings.theme')}><Segmented value={s.theme} onChange={(v) => set({ theme: v })} options={(['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`settings.theme.${v}`) }))} /></Row>
        <Row label={t('settings.fontSize')}><Segmented value={s.fontScale} onChange={(v) => set({ fontScale: v })} options={[{ value: 0.9, label: 'A−' }, { value: 1, label: 'A' }, { value: 1.12, label: 'A+' }, { value: 1.25, label: 'A++' }]} /></Row>
        <Row label={t('settings.reduceMotion')}><Switch checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} label={t('settings.reduceMotion')} /></Row>
      </Section>

      <Section title={t('settings.audio')}>
        <Row label={t('settings.accent')}><Segmented value={s.accent} onChange={(v) => set({ accent: v })} options={[{ value: 'en-GB', label: 'British' }, { value: 'en-US', label: 'American' }]} /></Row>
        <Row label={t('settings.voice')} hint={t('settings.voiceHelp')}>
          <select className="select" style={{ maxWidth: 260 }} value={s.voiceURI ?? ''} onChange={(e) => { set({ voiceURI: e.target.value }); const v = voiceList.find((x) => x.voiceURI === e.target.value); speak('She was reluctant to accept the offer.', { accent: s.accent, rate: s.speechRate, voiceURI: v?.voiceURI }) }} aria-label={t('settings.voice')}>
            <option value="">{t('settings.voiceAuto')}</option>
            {voiceList.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}
          </select>
        </Row>
        <Row label={t('settings.translations')} hint={t('settings.translationsHint')}><Switch checked={s.showTranslations !== false} onChange={(v) => set({ showTranslations: v })} label={t('settings.translations')} /></Row>
        <Row label={t('settings.speechRate')}>
          <input className="range" style={{ maxWidth: 200 }} type="range" min={0.6} max={1.2} step={0.05} value={s.speechRate} onChange={(e) => set({ speechRate: Number(e.target.value) })} aria-label={t('settings.speechRate')} />
        </Row>
        <Row label={t('settings.autoplay')}><Switch checked={s.autoPlayAudio} onChange={(v) => set({ autoPlayAudio: v })} label={t('settings.autoplay')} /></Row>
        <Row label={t('settings.testVoice')} hint={voice ? undefined : t('settings.noVoice')}>
          <button className="btn btn-secondary btn-sm" onClick={() => speak('She was reluctant to accept the offer.', { accent: s.accent, rate: s.speechRate, voiceURI: s.voiceURI })}><Volume2 /> {t('common.listen')}</button>
        </Row>
      </Section>

      <Section title={t('settings.reminders')}>
        <Row label={t('settings.reminders')} hint={t('settings.remindersNote')}>
          <Switch checked={s.reminders} label={t('settings.reminders')} onChange={async (v) => {
            if (v && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission()
            set({ reminders: v })
          }} />
        </Row>
      </Section>

      <Section title={t('settings.data')}>
        <Row label={t('settings.offline')} hint={swActive ? t('settings.offlineReady') : t('settings.offlineNot')}><span className={`badge ${swActive ? 'badge-success' : ''}`}>{swActive ? 'ON' : 'OFF'}</span></Row>
        <Row label={t('settings.storage')} hint={persisted ? t('settings.storageOn') : t('settings.storageOff')}><span className={`badge ${persisted ? 'badge-success' : 'badge-warning'}`}>{persisted ? 'ON' : 'OFF'}</span></Row>
        <Row label={t('settings.backup')}>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-secondary btn-sm" onClick={async () => downloadText(backupFileName(), JSON.stringify(await exportBackup(p.id)))}><Download /> {p.name}</button>
            <button className="btn btn-secondary btn-sm" onClick={async () => downloadText(backupFileName(), JSON.stringify(await exportBackup()))}><Download /> {t('common.all')}</button>
          </div>
        </Row>
        <Row label={t('settings.restore')}>
          <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload /> JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = '' }} />
        </Row>
        <Row label={t('settings.privacy')} hint={t('settings.privacyText')}><span /></Row>
        <Row label={t('settings.reset')} hint={t('settings.resetText')}><button className="btn btn-danger btn-sm" onClick={() => setConfirm('reset')}>{t('settings.reset')}</button></Row>
        <Row label={t('settings.deleteProfile')} hint={t('settings.deleteText')}><button className="btn btn-danger btn-sm" onClick={() => setConfirm('delete')}>{t('settings.deleteProfile')}</button></Row>
      </Section>

      <Section title={t('settings.install')}>
        {standalone ? <Row label={t('install.installed')}><span className="badge badge-success">✓</span></Row> : (
          <>
            {deferredInstall && <Row label={t('install.title')}><button className="btn btn-primary btn-sm" onClick={() => void deferredInstall?.prompt()}><Smartphone /> {t('install.button')}</button></Row>}
            <Row label="iPhone / iPad" hint={t('install.ios')}><span /></Row>
            <Row label="Mac" hint={t('install.mac')}><span /></Row>
            <Row label="Android" hint={t('install.android')}><span /></Row>
            <Row label="Windows" hint={t('install.windows')}><span /></Row>
          </>
        )}
      </Section>

      <Section title={t('settings.about')}>
        <Row label={t('settings.version')}><span className="num muted">{__APP_VERSION__}</span></Row>
        <Row label={t('settings.content')} hint={content.packs.map((x) => x.license).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}>
          <span className="muted num" style={{ fontSize: 'var(--text-sm)' }}>{t('settings.contentPacks', { n: content.packs.length, w: content.words.length })}</span>
        </Row>
      </Section>

      <ConfirmDialog open={confirm === 'reset'} onClose={() => setConfirm(null)} danger title={t('settings.reset')} body={t('settings.resetText')} confirmLabel={t('settings.reset')}
        onConfirm={() => void clearProfileData(p.id).then(() => updateProfile(p.id, { placementAt: null, level: { overall: null, vocabulary: null, grammar: null, reading: null, listening: null } }))} />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} danger title={t('settings.deleteProfile')} body={t('settings.deleteText')} confirmLabel={t('common.delete')}
        onConfirm={() => { const id = p.id; setActive(null); navigate('/profiles'); void deleteProfile(id) }} />
    </div>
  )
}
