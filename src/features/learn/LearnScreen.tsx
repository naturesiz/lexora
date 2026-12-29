import { writingTargets } from '../../engine/natureWriting'
import { dateKey } from '../../lib/date'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Layers, Zap } from 'lucide-react'
import { CATEGORIES, CEFR_LEVELS } from '../../content/constants'
import { useProfile, useT } from '../../state/hooks'
import { Art, Tile } from '../../components/art'
import { CategoryIcon } from '../../components/CategoryIcon'
import { PageHeader } from '../../components/ui'
import { useDashboard } from '../today/useDashboard'
import { natureRoute } from '../../engine/studyMode'
import { STAGES } from '../../engine/learningLoop'
import { TRIAL_ORDER } from '../../engine/teachingTrial'
import { WeekCard } from '../week/WeekCard'
import { isUnfinished } from '../../engine/wordSelection'

export function LearnScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const dashboard = useDashboard(p)
  if (!dashboard) return null
  const { words, stateMap: states, nextNew: next, batch, due: dueWords, plan } = dashboard
  const due = dueWords.length
  const trialLearned = TRIAL_ORDER.filter(id => states.get(id)?.card).length
  const trialOpen = TRIAL_ORDER.some(id => {
    const s = states.get(id)
    return !s || (s.status === 'new' && !s.card) || isUnfinished(s)
  })
  const quick = plan.find(i => i.reason === 'natureReview' && i.done < i.count)

  return (
    <div className="page rise-in">
      <PageHeader title={t('learn.title')} subtitle={t('learn.subtitle')} />
      {p.settings.learningMode === 'nature' && writingTargets(words.words, states, dateKey()).length > 0 &&
        <Link className="btn btn-secondary btn-block" to="/session/writing">{t('writing.title')}</Link>}
      <WeekCard states={dashboard.states} />
      <div className="grid grid-2">
        <section className="card card-art">
          <Art name="learn" />
          <div className="card-body stack">
            <div className="row"><Tile color="--c-accent"><BookOpen /></Tile><h2 className="section-title">{t('today.newWords')}</h2></div>
            <div className="row wrap" style={{ gap: 6 }}>
              {STAGES.map((s, i) => <span key={s.key} className="badge">{i + 1}. {t(`stage.${s.key}` as 'stage.present')}</span>)}
            </div>
            <div className="muted" style={{ fontSize: 'var(--text-sm)' }}>{next.slice(0, 6).map((w) => w.word).join(' · ') }</div>
            <button className="btn btn-primary btn-block" disabled={!batch} onClick={() => navigate( '/session/learn?n=' + batch)}>
              {batch ? t('learn.startNew', { n: batch }) : t('method.complete')}
            </button>
          </div>
        </section>
        <section className="card card-art">
          <Art name="review" />
          <div className="card-body stack">
            <div className="row"><Tile color="--c-info"><Layers /></Tile><h2 className="section-title">{t('today.due')}</h2></div>
            {quick && <Link className="btn btn-secondary btn-block" to={natureRoute}>{t('plan.reason.natureReview')}</Link>}
            <div className="stat-value">{due}</div>
            <div className="row wrap">
              <button className="btn btn-primary grow" disabled={!due} onClick={() => navigate('/session/review')}><Layers /> {t('learn.flashcards')}</button>
              <button className="btn btn-secondary grow" disabled={!due} onClick={() => navigate('/session/review?mode=quiz')}><Zap /> {t('learn.quizReview')}</button>
            </div>
          </div>
        </section>
      </div>

      <section className="card stack">
        <div className="section-head"><h2 className="section-title">{t('trial.title')}</h2>
          <span className="muted">{t('trial.progress', { n: trialLearned, total: TRIAL_ORDER.length })}</span></div>
        <p className="muted">{t('trial.about')}</p>
        {!trialOpen ? <p>{t('trial.done')}</p> : <>
          {!batch && <p>{t('trial.waiting')}</p>}
          <button className="btn btn-secondary btn-block" disabled={!batch} onClick={() => navigate('/session/learn?trial=1&n=' + batch)}>{t('trial.start')}</button>
        </>}
      </section>

      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('nav.library')}</h2><Link to="/words">{t('common.seeAll')}</Link></div>
        <div className="kmap" style={{ gridTemplateColumns: `minmax(120px, 1.9fr) repeat(${CEFR_LEVELS.length}, 1fr)` }}>
          <span />
          {CEFR_LEVELS.map((l) => <span key={l} className="kmap-head">{l}</span>)}
          {CATEGORIES.filter((c) => c !== 'grammar').map((c) => (
            <Row key={c} label={<><CategoryIcon category={c} />{t(`cat.${c}`)}</>} cells={CEFR_LEVELS.map((l) => {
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

function Row({ label, cells }: { label: ReactNode; cells: Array<{ total: number; learned: number; to: string }> }) {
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
