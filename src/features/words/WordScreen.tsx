import { MemoryScene } from '../learn/MemoryScene'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pause, Play, Star, Trash2, Sparkles } from 'lucide-react'
import { deleteCustomWord, setSuspended, toggleFavorite } from '../../db/repo'
import { channelStrength, DNA_KEYS } from '../../engine/dna'
import { formatInterval } from '../../engine/fsrs'
import { learningScore, SCORE_WEIGHTS } from '../../engine/learningScore'
import { ConfirmDialog, EmptyState, ProgressBar, Ring } from '../../components/ui'
import { useLang, useProfile, useT, useWordStates, useWords } from '../../state/hooks'
import { WordDetails, WordHeading } from '../learn/WordFace'
import type { StringKey } from '../../i18n'

const DNA_LABEL: Record<string, StringKey> = { recognition: 'words.dnaRecognition', recall: 'words.dnaRecall', listening: 'words.dnaListening', usage: 'words.dnaUsage', retention: 'words.retention' }

export default function WordScreen() {
  const { id = '' } = useParams()
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  const [confirmDel, setConfirmDel] = useState(false)
  if (!words || !states) return null
  const w = words.byId.get(decodeURIComponent(id))
  if (!w) return <div className="page"><EmptyState title={t('words.none')} /></div>
  const s = states.get(w.id)
  const ls = s ? learningScore(s) : null
  const now = Date.now()

  return (
    <div className="page page-narrow rise-in">
      <div className="row-between">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}><ArrowLeft /> {t('common.back')}</button>
        <div className="row" style={{ gap: 4 }}>
          <button className={`icon-btn${s?.favorite ? ' active' : ''}`} aria-pressed={!!s?.favorite} aria-label={t('words.favorites')} onClick={() => void toggleFavorite(p.id, w.id)}>
            <Star fill={s?.favorite ? 'currentColor' : 'none'} />
          </button>
          {s?.card && (
            <button className="icon-btn" aria-label={s.status === 'suspended' ? t('words.unsuspend') : t('words.suspend')} title={s.status === 'suspended' ? t('words.unsuspend') : t('words.suspend')}
              onClick={() => void setSuspended(p.id, w.id, s.status !== 'suspended')}>{s.status === 'suspended' ? <Play /> : <Pause />}</button>
          )}
          {w.id.startsWith('u-') && <button className="icon-btn" aria-label={t('common.delete')} onClick={() => setConfirmDel(true)}><Trash2 /></button>}
        </div>
      </div>

      <WordHeading w={w} />
      <MemoryScene key={w.id} word={w} />
      <section className="card card-pad-lg"><WordDetails w={w} all /></section>

      <section className="card stack">
        <div className="section-head" style={{ marginBottom: 0 }}><h2 className="section-title">{t('words.dna')}</h2>
          {s?.card && <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('words.due', { when: s.due <= now ? '—' : formatInterval(s.due - now, lang) })}</span>}
        </div>
        {ls && s?.introducedAt ? (
          <>
            <div className="row" style={{ gap: 'var(--space-8)' }}>
              <div className="row"><Ring value={ls.score / 100} size={72} color="var(--c-ink)"><span>{ls.score}</span></Ring><span className="stat-label" style={{ marginTop: 0 }}>{t('words.score')}</span></div>
              <div className="row"><Ring value={ls.recallProbability ?? 0} size={72} color="var(--c-success)"><span>{ls.recallProbability == null ? '—' : `${Math.round(ls.recallProbability * 100)}%`}</span></Ring><span className="stat-label" style={{ marginTop: 0 }}>{t('words.recallProb')}</span></div>
            </div>
            <div className="stack-sm">
              {DNA_KEYS.map((k) => (
                <div key={k} className="row" style={{ gap: 10 }}>
                  <span style={{ width: 150, fontSize: 'var(--text-sm)' }} className="muted">{t(DNA_LABEL[k] as StringKey)}</span>
                  <div className="grow"><ProgressBar value={channelStrength(s.dna[k])} thin /></div>
                  <span className="num subtle" style={{ width: 70, textAlign: 'right', fontSize: 'var(--text-xs)' }}>{s.dna[k].correct}/{s.dna[k].n} · {Math.round(ls.parts[k])}/{SCORE_WEIGHTS[k]}</span>
                </div>
              ))}
              <div className="row" style={{ gap: 10 }}>
                <span style={{ width: 150, fontSize: 'var(--text-sm)' }} className="muted">{t('words.retention')}</span>
                <div className="grow"><ProgressBar value={ls.parts.retention / SCORE_WEIGHTS.retention} thin color="var(--c-success)" /></div>
                <span className="num subtle" style={{ width: 70, textAlign: 'right', fontSize: 'var(--text-xs)' }}>{Math.round(ls.parts.retention)}/{SCORE_WEIGHTS.retention}</span>
              </div>
            </div>
            <p className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('words.scoreExplain')}</p>
          </>
        ) : (
          <div className="row-between wrap">
            <span className="muted">{t('words.notStudied')}</span>
            <Link to={`/session/learn?word=${encodeURIComponent(w.id)}&n=4`} className="btn btn-primary btn-sm"><Sparkles /> {t('words.addToday')}</Link>
          </div>
        )}
      </section>
      <ConfirmDialog open={confirmDel} onClose={() => setConfirmDel(false)} danger title={t('common.delete')} body={`${w.word} — ${t('common.confirm')}`} confirmLabel={t('common.delete')}
        onConfirm={() => { void deleteCustomWord(p.id, w.id).then(() => navigate('/words')) }} />
    </div>
  )
}
