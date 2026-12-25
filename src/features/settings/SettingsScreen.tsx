import { useEffect, useState, type ReactNode } from 'react'
import { UpdateControls } from '../../app/PwaPrompt'
import { useUpdates } from '../../app/updates'
import { useNavigate } from 'react-router-dom'
import { Download, Smartphone, Volume2 } from 'lucide-react'
import { content } from '../../content'
import { CATEGORIES } from '../../content/constants'
import type { Category } from '../../content/schema'
import { RestoreBackup } from './RestoreBackup'
import { ProfileColors } from '../../components/ui'
import { clearProfileData, deleteProfile, updateProfile } from '../../db/repo'
import type { ProfileSettings } from '../../db/types'
import { ConfirmDialog, PageHeader, Segmented, Switch } from '../../components/ui'
import { useLiveQuery } from 'dexie-react-hooks'
import { getBackupRecord } from '../../db/backupRecord'
import { saveBackupFile } from './saveBackupFile'
import { VOICE_SAMPLE } from '../../content/spoken'
import { countRecordings, downloadRecordings, RECORDED_VOICE, useRecordings } from '../../lib/recordings'
import { rankedVoices, speak, speechSupported, stopSpeaking, voiceTier } from '../../lib/speech'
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

/** During a lesson or test, hide what would replace the profile, erase its data or reload the app underneath. */
export default function SettingsScreen({ panel, duringSession }: { panel?: boolean; duringSession?: boolean }) {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const setActive = useApp((s) => s.setActiveProfile)
  const s = p.settings
  const set = (patch: Partial<ProfileSettings>) => void updateProfile(p.id, { settings: patch })
  const [name, setName] = useState(p.name)
  const [confirm, setConfirm] = useState<'reset' | 'placement' | 'delete' | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const swActive = useUpdates(s => s.ready)
  const [candidate, setCandidate] = useState<string>()
  const [previewFailed, setPreviewFailed] = useState(false)
  const [voiceList, setVoiceList] = useState<SpeechSynthesisVoice[]>([])
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false))
    const load = () => setVoiceList(speechSupported() ? rankedVoices(p.settings.accent) : [])
    load()
    window.addEventListener('online', load)
    window.addEventListener('offline', load)
    window.addEventListener('focus', load)
    if (speechSupported()) speechSynthesis.addEventListener?.('voiceschanged', load)
    return () => {
      stopSpeaking()
      window.removeEventListener('online', load)
      window.removeEventListener('offline', load)
      window.removeEventListener('focus', load)
      if (speechSupported()) speechSynthesis.removeEventListener?.('voiceschanged', load)
    }
  }, [p.settings.accent])

  const recordings = useRecordings()
  const lastBackup = useLiveQuery(() => getBackupRecord(p.id), [p.id])?.lastBackupAt
  useEffect(() => { void countRecordings(p.settings.accent) }, [p.settings.accent])

  const saved = voiceList.find(v => v.voiceURI === s.voiceURI)?.voiceURI ?? ''
  const unavailable = !!s.voiceURI && !saved
  const selected = candidate ?? saved
  const pending = candidate !== undefined && candidate !== s.voiceURI
  const missing = !!selected && !voiceList.some(v => v.voiceURI === selected)
  function preview(voiceURI: string) {
    setPreviewFailed(false)
    speak(VOICE_SAMPLE, { accent: s.accent, rate: s.speechRate, voiceURI, preview: true,
      onState: state => { if (state === 'failed') setPreviewFailed(true) } })
  }
  function voiceLabel(v: SpeechSynthesisVoice) {
    const tier = voiceTier(v)
    const quality = tier === 'standard' ? '' : ' · ' + t(`voice.${tier}`)
    return v.name + quality + ' · ' + v.lang + ' · ' + t(v.localService ? 'settings.localVoice' : 'settings.networkVoice')
  }

  return (
    <div className={panel ? 'stack-lg' : 'page page-narrow rise-in'}>
      {!panel && <PageHeader title={t('settings.title')} />}
      {duringSession && <p className="muted">{t('settings.duringSession')}</p>}

      <Section title={t('settings.profile')}>
        <Row label={t('onboard.name')}>
          <input className="input" style={{ maxWidth: 240 }} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== p.name && void updateProfile(p.id, { name: name.trim() })} />
        </Row>
        <Row label={t('onboard.color')}>
          <ProfileColors t={t} value={p.color} onChange={color => void updateProfile(p.id, { color })} />
        </Row>
        {!duringSession && <Row label={t('nav.switchProfile')}><button className="btn btn-secondary btn-sm" onClick={() => { setActive(null); navigate('/profiles') }}>{t('nav.switchProfile')}</button></Row>}
      </Section>

      <Section title={t('settings.learning')}>
        <Row label={t('settings.dailyMinutes')}><Segmented value={s.dailyMinutes} onChange={(v) => set({ dailyMinutes: v })} options={[5, 10, 15, 20, 30, 45].map((m) => ({ value: m, label: `${m}` }))} /></Row>
        <Row label={t('method.title')} hint={t(s.learningMode === 'nature' ? 'method.natureHelp' : 'method.adaptiveHelp')}>
          <Segmented label={t('method.title')} value={s.learningMode ?? 'adaptive'} onChange={v => set({ learningMode: v })}
            options={[{ value: 'adaptive', label: t('method.adaptive') }, { value: 'nature', label: t('method.nature') }]} />
        </Row>
        {s.learningMode === 'nature' && <Row label={t('method.review')} hint={t(s.natureReview === 'spaced' ? 'method.spacedHelp' : 'method.dailyHelp')}>
          <Segmented label={t('method.review')} value={s.natureReview ?? 'daily'} onChange={v => set({ natureReview: v })}
            options={[{ value: 'daily', label: t('method.daily') }, { value: 'spaced', label: t('method.spaced') }]} />
        </Row>}
        <Row label={t('onboard.focus')}>
          <div className="row wrap" style={{ gap: 6 }}>
            {CATEGORIES.filter((c) => c !== 'grammar').map((c: Category) => (
              <button key={c} className="chip" aria-pressed={s.focusCategories.includes(c)} onClick={() => set({ focusCategories: s.focusCategories.includes(c) ? s.focusCategories.filter((x) => x !== c) : [...s.focusCategories, c] })}>{t(`cat.${c}`)}</button>
            ))}
          </div>
        </Row>
        {!duringSession && <Row label={t('placement.title')} hint={p.level.overall ? `${p.level.overall} · ${t(`level.${p.level.overall}`)}` : t('today.levelUnknown')}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/placement')}>{p.placementAt ? t('placement.retake') : t('onboard.takeTest')}</button>
        </Row>}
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
          <select className="select voice-options" value={missing ? '' : selected} onChange={e => {
            const uri = e.target.value
            setCandidate(uri)
            preview(uri)
          }} aria-label={t('settings.voice')}>
            <option value="">{t('settings.recordedVoice', { name: RECORDED_VOICE[s.accent].name })}</option>
            {voiceList.map(v => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
          </select>
        </Row>
        {unavailable && <p className="muted" role="status">{t('voice.fallback')}</p>}
        {pending && <div className="stack-sm">
          <p className="muted">{t('voice.compare')}</p>
          <div className="row wrap">
            <button className="btn btn-secondary" onClick={() => preview(saved)}>{t('voice.saved')}</button>
            <button className="btn btn-secondary" disabled={missing} onClick={() => preview(selected)}>{t('voice.try')}</button>
            <button className="btn btn-primary" disabled={missing} onClick={() => {
              set({ voiceURI: selected })
              setCandidate(undefined)
              setPreviewFailed(false)
            }}>{t('voice.apply')}</button>
            <button className="btn btn-ghost" onClick={() => {
              stopSpeaking()
              setCandidate(undefined)
              setPreviewFailed(false)
            }}>{t('common.cancel')}</button>
          </div>
        </div>}
        {(previewFailed || missing) && <p role="status">{t('voice.failed')}</p>}
        <Row label={t('settings.translations')} hint={t('settings.translationsHint')}><Switch checked={s.showTranslations !== false} onChange={(v) => set({ showTranslations: v })} label={t('settings.translations')} /></Row>
        <Row label={t('settings.speechRate')}>
          <input className="range" style={{ maxWidth: 200 }} type="range" min={0.6} max={1.2} step={0.05} value={s.speechRate} onChange={(e) => set({ speechRate: Number(e.target.value) })} aria-label={t('settings.speechRate')} />
        </Row>
        <Row label={t('settings.autoplay')}><Switch checked={s.autoPlayAudio} onChange={(v) => set({ autoPlayAudio: v })} label={t('settings.autoplay')} /></Row>
        <Row label={t('settings.recordings')} hint={t(recordings.failed ? 'settings.recordingsFailed' : 'settings.recordingsReady', { n: recordings.ready, total: recordings.total })}>
          {recordings.ready < recordings.total && <button className="btn btn-secondary btn-sm" disabled={recordings.running}
            onClick={() => void downloadRecordings(s.accent, new AbortController().signal)}>{t(recordings.running ? 'settings.recordingsRunning' : 'settings.recordingsGet')}</button>}
        </Row>
        {!pending && <Row label={t('settings.testVoice')} hint={voiceList.length ? undefined : t('settings.noVoice')}>
          <button className="btn btn-secondary btn-sm" onClick={() => preview(saved)}><Volume2 /> {t('common.listen')}</button>
        </Row>}
      </Section>

      <Section title={t('settings.reminders')}>
        <p className="muted">{t('settings.remindersNote')}</p>
      </Section>

      <Section title={t('settings.data')}>
        <Row label={t('settings.offline')} hint={swActive ? t('settings.offlineReady') : t('settings.offlineNot')}><span className={`badge ${swActive ? 'badge-success' : ''}`}>{swActive ? 'ON' : 'OFF'}</span></Row>
        <Row label={t('settings.storage')} hint={persisted ? t('settings.storageOn') : t('settings.storageOff')}><span className={`badge ${persisted ? 'badge-success' : 'badge-warning'}`}>{persisted ? 'ON' : 'OFF'}</span></Row>
        <Row label={t('settings.backup')} hint={lastBackup ? t('backup.last', { date: new Date(lastBackup).toLocaleDateString(s.uiLang === 'tr' ? 'tr-TR' : 'en-GB') }) : t('backup.none')}>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => void saveBackupFile(p.id)}><Download /> {p.name}</button>
            <button className="btn btn-secondary btn-sm" onClick={() => void saveBackupFile()}><Download /> {t('common.all')}</button>
          </div>
        </Row>
        {!duringSession && <Row label={t('settings.restore')}>
          <RestoreBackup key={p.id} />
        </Row>}
        <Row label={t('settings.privacy')} hint={t('settings.privacyText')}><span /></Row>
        {!duringSession && <>
          <Row label={t('settings.resetPlacement')} hint={t('settings.resetPlacementText')}>
            <button className="btn btn-danger btn-sm" onClick={() => setConfirm('placement')}>{t('settings.resetPlacement')}</button>
          </Row>
          <Row label={t('settings.reset')} hint={t('settings.resetText')}><button className="btn btn-danger btn-sm" onClick={() => setConfirm('reset')}>{t('settings.reset')}</button></Row>
          <Row label={t('settings.deleteProfile')} hint={t('settings.deleteText')}><button className="btn btn-danger btn-sm" onClick={() => setConfirm('delete')}>{t('settings.deleteProfile')}</button></Row>
        </>}
      </Section>

      {!duringSession && <Section title={t('settings.install')}>
        {standalone ? <Row label={t('install.installed')}><span className="badge badge-success">✓</span></Row> : (
          <>
            {deferredInstall && <Row label={t('install.title')}><button className="btn btn-primary btn-sm" onClick={() => void deferredInstall?.prompt()}><Smartphone /> {t('install.button')}</button></Row>}
            <Row label="iPhone / iPad" hint={t('install.ios')}><span /></Row>
            <Row label="Mac" hint={t('install.mac')}><span /></Row>
            <Row label="Android" hint={t('install.android')}><span /></Row>
            <Row label="Windows" hint={t('install.windows')}><span /></Row>
          </>
        )}
      </Section>}

      <Section title={t('settings.about')}>
        <Row label={t('settings.version')}><span className="num muted">{__APP_VERSION__}</span></Row>
        {!duringSession && <UpdateControls />}
        <Row label={t('settings.content')} hint={content.packs.map((x) => x.license).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}>
          <span className="muted num" style={{ fontSize: 'var(--text-sm)' }}>{t('settings.contentPacks', { n: content.packs.length, w: content.words.length })}</span>
        </Row>
      </Section>

      <ConfirmDialog open={confirm === 'placement'} onClose={() => setConfirm(null)} danger title={t('settings.resetPlacement')} body={t('settings.resetPlacementText')} confirmLabel={t('settings.resetPlacement')}
        onConfirm={() => void clearProfileData(p.id, 'placement').then(() => useApp.getState().toast(t('settings.levelCleared'))).catch(() => useApp.getState().toast(t('settings.resetFailed')))} />
      <ConfirmDialog open={confirm === 'reset'} onClose={() => setConfirm(null)} danger title={t('settings.reset')} body={t('settings.resetText')} confirmLabel={t('settings.reset')}
        onConfirm={() => void clearProfileData(p.id).then(() => useApp.getState().toast(t('settings.progressCleared'))).catch(() => useApp.getState().toast(t('settings.resetFailed')))} />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} danger title={t('settings.deleteProfile')} body={t('settings.deleteText')} confirmLabel={t('common.delete')}
        onConfirm={() => { const id = p.id; setActive(null); navigate('/profiles'); void deleteProfile(id) }} />
    </div>
  )
}
