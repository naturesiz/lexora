import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, Brain, ChevronRight, Gauge, Radar, RotateCcw, Sparkles, Target, Wrench, BookText, MessagesSquare, Headphones, Library, Puzzle } from 'lucide-react'
import { useProfile, useT } from '../../state/hooks'
import { LevelBadge, ProgressBar, Ring, NoData } from '../../components/ui'
import { Art, LevelSteps, Tile } from '../../components/art'
import { BarChart, MemoryRadarViz } from '../../components/charts'
import { planMinutes, planProgress, type PlanItem } from '../../engine/dailyPlan'
import { planRoute, useDashboard } from './useDashboard'
import { SKILLS } from '../../db/types'
import { CEFR_LEVELS } from '../../content/constants'
import { content } from '../../content/study'
import { BackupReminder } from './BackupReminder'
import { LastingReminder } from '../lasting/LastingReminder'
import { WeekCard } from '../week/WeekCard'
import { StoryReminder } from './StoryReminder'
import type { TFn } from '../../i18n'

const PLAN_ICON = { review: RotateCcw, learn: BookOpen, radar: Radar, skill: Target, mistakes: Wrench, placement: Gauge }
const PLAN_COLOR = { review: '--c-info', learn: '--c-accent', radar: '--c-success', skill: '--c-grammar', mistakes: '--c-danger', placement: '--c-listening' }
const SKILL_ICON = { vocabulary: Library, grammar: Puzzle, reading: BookText, listening: Headphones }

export function planTitle(t: TFn, item: PlanItem): string {
  switch (item.kind) {
    case 'review': return t('plan.review')
    case 'learn': return t('plan.learn')
    case 'radar': return t('plan.radar')
    case 'skill': return t('plan.skill', { skill: t(`skill.${item.skill ?? 'grammar'}`) })
    case 'mistakes': return t('plan.mistakes', { topic: content.grammarTopics.find((g) => g.id === item.topic)?.title ?? item.topic ?? '' })
    case 'placement': return t('plan.placement')
  }
}

export function TodayScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const d = useDashboard(p)
  if (!d) return null

  const hour = new Date().getHours()
  const greeting = hour < 12 ? t('today.greeting.morning') : hour < 18 ? t('today.greeting.afternoon') : t('today.greeting.evening')
  const next = d.plan.find(i => i.kind === 'learn' && i.done < i.count) ?? d.plan.find(i => i.done < i.count)
  const progress = planProgress(d.plan)
  const mins = planMinutes(d.plan)
  const today = d.today
  const activeMin = Math.round((today?.activeMs ?? 0) / 60000)
  const accuracy = today && today.answered ? Math.round((today.correct / today.answered) * 100) : null
  const studyDays = d.week.filter((w) => (w.stat?.answered ?? 0) + (w.stat?.reviews ?? 0) > 0).length
  const lang = p.settings.uiLang
  const dateStr = new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="page rise-in">
      <header className="page-header">
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>{dateStr}</div>
          <h1 className="page-title">{greeting}, {p.name.split(' ')[0]}</h1>
        </div>
      </header>

      {/* Continue learning — the one thing to do now */}
      <section className="card card-art hero">
        <div className="card-body">
          <div className="row" style={{ gap: 'var(--space-4)' }}>
            <Ring value={progress} size={64} stroke={7} color="var(--c-accent)" label={t('today.dailyProgress')}>
              <span style={{ fontSize: 'var(--text-sm)' }}>{Math.round(progress * 100)}%</span>
            </Ring>
            <div className="grow">
              <div className="eyebrow">{t(next ? 'today.continue' : 'today.planTitle')}</div>
              {next ? <>
                <div style={{ fontSize: 'var(--text-xl)', fontWeight: 600, letterSpacing: '-0.015em', lineHeight: 'var(--leading-snug)' }}>{planTitle(t, next)}</div>
                <div className="muted" style={{ fontSize: 'var(--text-sm)' }}>{t(`plan.reason.${next.reason}`)} · {t('today.planMinutes', { n: next.minutes })}</div>
              </> : <div className="muted">{t('today.planDone')}</div>}
            </div>
          </div>
          {next && <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate(planRoute(next))}>{t('common.start')} <ArrowRight /></button>}
        </div>
        <Art name={!next ? 'done' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'} />
      </section>

      <WeekCard states={d.states} />

      <BackupReminder p={p} states={d.states} />

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        {/* Daily plan */}
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('today.planTitle')}</h2><span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{t('today.planMinutes', { n: mins })}</span></div>
          <div className="list">
            {d.plan.map((item) => {
              const Icon = PLAN_ICON[item.kind]
              const complete = item.done >= item.count
              return (
                <Link key={item.kind} to={planRoute(item)} className="list-row list-row-link" style={{ opacity: complete ? 0.55 : 1 }}>
                  <Tile color={item.kind === 'skill' ? `--c-${item.skill ?? 'grammar'}` : PLAN_COLOR[item.kind]}><Icon /></Tile>
                  <div className="grow">
                    <div style={{ fontWeight: 560, textDecoration: complete ? 'line-through' : undefined }}>{planTitle(t, item)}</div>
                    <div className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t(`plan.reason.${item.reason}`)}</div>
                  </div>
                  <span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{item.kind !== 'placement' ? `${item.done}/${item.count}` : `${item.minutes} ${t('common.min')}`}</span>
                  <ChevronRight size={16} className="subtle" />
                </Link>
              )
            })}
          </div>
        </section>

        {/* Level */}
        <section className="card stack">
          <div className="section-head" style={{ marginBottom: 0 }}><h2 className="section-title">{t('today.level')}</h2><Link to="/placement" className="link">{p.placementAt ? t('placement.retake') : t('onboard.takeTest')}</Link></div>
          {p.level.overall ? (
            <>
              <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
                <div>
                  <div className="display" style={{ fontSize: 'var(--text-4xl)', lineHeight: 1 }}>{p.level.overall}</div>
                  <div className="muted">{t(`level.${p.level.overall}`)}</div>
                </div>
                <div className="grow"><LevelSteps level={p.level.overall} label={`${t('today.level')}: ${p.level.overall}`} /></div>
              </div>
              <div className="stack-sm">
                {SKILLS.map((s) => {
                  const l = p.level[s]
                  return (
                    <div key={s} className="row" style={{ gap: 10 }}>
                      <span className="muted" style={{ width: 92, fontSize: 'var(--text-sm)' }}>{t(`skill.${s}`)}</span>
                      <div className="grow"><ProgressBar thin value={l ? (CEFR_LEVELS.indexOf(l) + 1) / 6 : 0} color={`var(--c-${s})`} /></div>
                      <LevelBadge level={l} />
                    </div>
                  )
                })}
              </div>
            </>
          ) : <NoData>{t('today.levelUnknown')}</NoData>}
        </section>
      </div>

      <div className="grid grid-3">
        {/* New words */}
        <Link to={d.batch ? "/session/learn?n=" + d.batch : "/learn"} className="card card-interactive stack-sm">
          <div className="row-between"><span className="eyebrow">{t('today.newWords')}</span><Tile color="--c-accent"><Sparkles /></Tile></div>
          <div className="stat-value">{today?.newWords ?? 0}</div>
          <div className="subtle" style={{ fontSize: 'var(--text-sm)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nextNew.map((w) => w.word).join(' · ') || '—'}</div>
        </Link>
        {/* Due */}
        <Link to="/session/review" className="card card-interactive stack-sm">
          <div className="row-between"><span className="eyebrow">{t('today.due')}</span><Tile color="--c-info"><RotateCcw /></Tile></div>
          <div className="stat-value">{d.due.length}</div>
          <div className="subtle" style={{ fontSize: 'var(--text-sm)' }}>{d.due.length ? t('learn.review', { n: d.due.length }) : t('learn.reviewNone')}</div>
        </Link>
        {/* Daily progress */}
        <section className="card stack-sm">
          <div className="row-between"><span className="eyebrow">{t('today.dailyProgress')}</span><Tile color="--c-success"><Brain /></Tile></div>
          <div className="row" style={{ gap: 'var(--space-6)' }}>
            <div><div className="stat-value">{activeMin}</div><div className="stat-label">{t('today.activeMin')}</div></div>
            <div><div className="stat-value">{today?.answered ?? 0}</div><div className="stat-label">{t('today.answered')}</div></div>
            <div><div className="stat-value">{accuracy == null ? '—' : `${accuracy}%`}</div><div className="stat-label">{t('today.accuracy')}</div></div>
          </div>
        </section>
      </div>

      <div className="grid grid-2">
        {/* Weekly */}
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('today.weekly')}</h2><span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{studyDays}/7 · {t('today.streakDays')}</span></div>
          {d.week.some((w) => w.stat) ? (
            <BarChart ariaLabel={t('today.weekly')} height={140} color="var(--c-accent)" bars={d.week.map((w) => ({
              label: new Date(w.date + 'T12:00:00').toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { weekday: 'narrow' }),
              value: (w.stat?.reviews ?? 0) + (w.stat?.answered ?? 0),
            }))} />
          ) : <NoData />}
        </section>
        {/* Memory radar */}
        <Link to="/practice/radar" className="card card-interactive">
          <div className="section-head"><h2 className="section-title">{t('today.radar')}</h2><Radar size={16} className="subtle" /></div>
          {d.radar.length ? (
            <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'center' }}>
              <div style={{ width: 150, flex: 'none' }}>
                <MemoryRadarViz size={150} ariaLabel={t('today.radar')} points={d.radar.slice(0, 60).map((r) => ({ id: r.wordId, label: d.words.byId.get(r.wordId)?.word ?? r.wordId, r: r.r }))} />
              </div>
              <div className="stack-sm">
                <span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: 'var(--c-danger)' }} />{t('radar.critical')} <b className="num">{d.radarCounts.critical}</b></span>
                <span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: 'var(--c-warning)' }} />{t('radar.fading')} <b className="num">{d.radarCounts.fading}</b></span>
                <span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: 'var(--c-success)' }} />{t('radar.safe')} <b className="num">{d.radarCounts.safe}</b></span>
              </div>
            </div>
          ) : <NoData>{t('today.radarEmpty')}</NoData>}
        </Link>
      </div>

      <div className="grid grid-2">
        {/* Weakest skills */}
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('today.weakest')}</h2></div>
          {d.weakest.length ? (
            <div className="list">
              {d.weakest.map((s) => {
                const a = d.acc.find((x) => x.skill === s)
                const Icon = SKILL_ICON[s]
                return (
                  <Link key={s} to={`/session/quiz?preset=skill&skill=${s}`} className="list-row list-row-link">
                    <Tile color={`--c-${s}`}><Icon /></Tile>
                    <span className="grow">{t(`skill.${s}`)}</span>
                    <span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{a?.accuracy != null && a.n >= 8 ? `${Math.round(a.accuracy * 100)}%` : <LevelBadge level={p.level[s]} />}</span>
                    <ChevronRight size={16} className="subtle" />
                  </Link>
                )
              })}
            </div>
          ) : <NoData />}
        </section>
        {/* Recommended */}
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('today.recommended')}</h2></div>
          <div className="list">
            {d.weakTopics[0] && (
              <Link to="/practice/mistakes" className="list-row list-row-link">
                <Tile color="--c-danger"><Wrench /></Tile><span className="grow">{content.grammarTopics.find((g) => g.id === d.weakTopics[0]?.topic)?.title}</span><span className="badge badge-danger">{t('practice.mistakes')}</span>
              </Link>
            )}
            {d.grammarTopicFor && (
              <Link to={`/session/quiz?preset=topic&topic=${d.grammarTopicFor.id}`} className="list-row list-row-link">
                <Tile color="--c-grammar"><Puzzle /></Tile><span className="grow">{d.grammarTopicFor.title}</span><LevelBadge level={d.grammarTopicFor.level} />
              </Link>
            )}
            <LastingReminder states={d.states} />
            <StoryReminder states={d.stateMap} />
            {content.stories[0] && (
              <Link to="/practice/stories" className="list-row list-row-link">
                <Tile color="--c-reading"><BookText /></Tile><span className="grow">{t('practice.stories')}</span><ChevronRight size={16} className="subtle" />
              </Link>
            )}
            <Link to="/practice/sim" className="list-row list-row-link">
              <Tile color="--c-vocabulary"><MessagesSquare /></Tile><span className="grow">{t('practice.sim')}</span><ChevronRight size={16} className="subtle" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
