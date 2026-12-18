import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Layers, Zap } from 'lucide-react'
import { CATEGORIES, CEFR_LEVELS } from '../../content/schema'
import { useProfile, useT, useWordStates, useWords } from '../../state/hooks'
import { PageHeader } from '../../components/ui'
import { selectNewWords } from '../../engine/wordSelection'
import { STAGES } from '../../engine/learningLoop'

export function LearnScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  if (!words || !states) return null
  const now = Date.now()
  const due = [...states.values()].filter((s) => s.card && s.due <= now && s.status !== 'suspended').length
  const next = selectNewWords(words.words, states, p.level.vocabulary, p.settings.focusCategories, p.settings.newWordsPerDay)
  const inLoop = [...states.values()].filter((s) => s.status === 'learning' && !s.card)

  return (
    <div className="page rise-in">
      <PageHeader title={t('learn.title')} subtitle={t('learn.subtitle')} />
      <div className="grid grid-2">
        <section className="card card-pad-lg stack">
          <div className="row"><BookOpen size={20} strokeWidth={1.7} /><h2 className="section-title">{t('today.newWords')}</h2></div>
          <div className="row wrap" style={{ gap: 6 }}>
            {STAGES.map((s, i) => <span key={s.key} className="badge">{i + 1}. {t(`stage.${s.key}` as 'stage.present')}</span>)}
          </div>
          <div className="muted" style={{ fontSize: 'var(--text-sm)' }}>{next.slice(0, 6).map((w) => w.word).join(' · ') || t('learn.noNew')}</div>
          <button className="btn btn-primary btn-block" disabled={!next.length && !inLoop.length} onClick={() => navigate('/session/learn')}>
            {t('learn.startNew', { n: Math.min(6, Math.max(next.length, inLoop.length)) })}
          </button>
        </section>
        <section className="card card-pad-lg stack">
          <div className="row"><Layers size={20} strokeWidth={1.7} /><h2 className="section-title">{t('today.due')}</h2></div>
          <div className="stat-value">{due}</div>
          <div className="row">
            <button className="btn btn-primary grow" disabled={!due} onClick={() => navigate('/session/review')}><Layers /> {t('learn.flashcards')}</button>
            <button className="btn btn-secondary grow" disabled={!due} onClick={() => navigate('/session/review?mode=quiz')}><Zap /> {t('learn.quizReview')}</button>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('nav.library')}</h2><Link to="/words">{t('common.seeAll')}</Link></div>
        <div className="kmap" style={{ gridTemplateColumns: `minmax(120px, 1.4fr) repeat(${CEFR_LEVELS.length}, 1fr)` }}>
          <span />
          {CEFR_LEVELS.map((l) => <span key={l} className="kmap-head">{l}</span>)}
          {CATEGORIES.filter((c) => c !== 'grammar').map((c) => (
            <Row key={c} label={t(`cat.${c}`)} cells={CEFR_LEVELS.map((l) => {
              const ws = words.words.filter((w) => w.level === l && w.categories.includes(c))
              const learned = ws.filter((w) => states.get(w.id)?.card).length
              return { total: ws.length, learned, to: `/words?cat=${c}&level=${l}` }
            })} />
          ))}
        </div>
      </section>
    </div>
  )
}

function Row({ label, cells }: { label: string; cells: Array<{ total: number; learned: number; to: string }> }) {
  return (
    <>
      <span className="kmap-row-label">{label}</span>
      {cells.map((c, i) => c.total === 0 ? <span key={i} className="kmap-cell empty-cell">·</span> : (
        <Link key={i} to={c.to} className="kmap-cell" title={`${c.learned}/${c.total}`}
          style={{ background: `color-mix(in srgb, var(--c-vocabulary) ${Math.round(8 + (c.learned / c.total) * 70)}%, var(--c-surface))`, color: c.learned / c.total > 0.5 ? '#fff' : 'var(--c-text)' }}>
          {c.learned}/{c.total}
        </Link>
      ))}
    </>
  )
}
