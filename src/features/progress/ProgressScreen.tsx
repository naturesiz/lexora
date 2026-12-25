import { NatureRetention } from './NatureRetentionCard'
import { TeachingTrial } from './TeachingTrialCard'
import { GradeShadow } from './GradeShadowCard'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, type ReactNode } from 'react'
import { BookOpen, Brain, Check, Eye, PenLine, Repeat2, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { content } from '../../content/study'
import { CATEGORIES, CEFR_LEVELS } from '../../content/constants'
import { loadProgress, saveSummary } from './loadProgress'
import { SKILLS } from '../../db/types'
import { learningScore } from '../../engine/learningScore'
import { BarChart, CalendarHeatmap, Distribution, Legend, LineChart, RadarChart } from '../../components/charts'
import { Art, LevelSteps } from '../../components/art'
import { CategoryIcon } from '../../components/CategoryIcon'
import { LevelBadge, NoData, PageHeader, Stat } from '../../components/ui'
import { useProfile, useT, useWords } from '../../state/hooks'
import * as A from './analytics'

const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)

export default function ProgressScreen() {
  const t = useT()
  const p = useProfile()
  const words = useWords(p.id)
  const data = useLiveQuery(() => loadProgress(p.id), [p.id])
  const unsaved = data?.unsaved
  // Only a cache. If storing fails, the next visit counts again.
  useEffect(() => { if (unsaved) void saveSummary(p.id, unsaved).catch(() => {}) }, [p.id, unsaved])
  if (!data || !words) return null
  const { now, accuracy, skillAcc, missedWords, missedTopics } = data
  const locale = p.settings.uiLang === 'tr' ? 'tr-TR' : 'en-GB'
  const totals = A.vocabularyTotals(data.states, now)
  const retention = A.retentionRate(data.logs, now)
  const due = data.states.filter((s) => s.card && s.due <= now && s.status !== 'suspended').length
  const growth = A.vocabularyGrowth(data.states, 30, now)
  const trend = A.retentionTrend(data.logs, 8, now)
  const hasSkillData = Object.values(skillAcc).some((v) => v != null)
  const cal = A.calendar(data.stats, 112, now)
  const mastery = A.masteryDistribution(data.states, now)
  const weeks = A.periodTotals(data.stats, 'week', 8, now, locale)
  const months = A.periodTotals(data.stats, 'month', 6, now, locale)
  const stateMap = new Map(data.states.map((s) => [s.wordId, s]))
  const bandColors = { new: 'var(--c-surface-3)', fragile: 'var(--c-danger)', developing: 'var(--c-warning)', solid: 'var(--c-info)', mastered: 'var(--c-success)' }

  return (
    <div className="page rise-in">
      <PageHeader title={t('progress.title')} subtitle={t('progress.subtitle')} />

      <section className="card card-art hero">
        <div className="card-body">
          <div className="eyebrow">{t('progress.level')}</div>
          {p.level.overall
            ? <LevelSteps level={p.level.overall} label={`${t('progress.level')}: ${p.level.overall}`} />
            : <p className="muted">{t('today.levelUnknown')}</p>}
        </div>
        <Art name="progress" className="art-right" />
      </section>

      <section className="card card-pad-lg">
        <div className="grid grid-4" style={{ rowGap: 'var(--space-6)' }}>
          <Stat icon={<BookOpen />} color="--c-info" value={totals.learned} label={t('progress.learned')} />
          <Stat value={totals.learned ? totals.retained : '—'} icon={<Brain />} color="--c-grammar" label={t('progress.estimated')} help={t('progress.estimatedHelp')} />
          <Stat value={totals.learned ? totals.active : '—'} icon={<PenLine />} color="--c-accent" label={t('progress.active')} help={t('progress.activeHelp')} />
          <Stat value={totals.learned ? totals.passive : '—'} icon={<Eye />} color="--c-listening" label={t('progress.passive')} help={t('progress.passiveHelp')} />
          <Stat icon={<Repeat2 />} color="--c-success" value={pct(retention)} label={t('progress.retention')} help={t('progress.retentionHelp')} />
          <Stat icon={<Check />} color="--c-success" value={pct(accuracy)} label={t('progress.accuracy')} />
          <Stat icon={<RotateCcw />} color="--c-info" value={due} label={t('progress.due')} />
        </div>
      </section>

      {(p.settings.learningMode === 'nature' || data.states.some(s => s.natureDay)) &&
        <NatureRetention data={data.nature} />}

      {data.trial.plan.learned + data.trial.standard.learned > 0 && <TeachingTrial data={data.trial} />}

      <div className="grid grid-2">
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('progress.growth')}</h2><span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('common.days', { n: 30 })}</span></div>
          {growth ? <LineChart ariaLabel={t('progress.growth')} series={[{ label: 'words', color: 'var(--c-vocabulary)', points: growth, area: true }]} /> : <NoData />}
        </section>
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('progress.retentionTrend')}</h2><span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('common.weeks', { n: 8 })}</span></div>
          {trend ? <LineChart ariaLabel={t('progress.retentionTrend')} yMax={100} format={(v) => `${Math.round(v)}%`} series={[{ label: 'retention', color: 'var(--c-success)', points: trend }]} /> : <NoData />}
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card stack">
          <div className="section-head" style={{ marginBottom: 0 }}><h2 className="section-title">{t('progress.skillRadar')}</h2></div>
          {hasSkillData || p.level.overall ? (
            <>
              <RadarChart ariaLabel={t('progress.skillRadar')} axes={SKILLS.map((s) => t(`skill.${s}`))} layers={[
                ...(p.level.overall ? [{ label: 'level', color: 'var(--c-text-3)', values: SKILLS.map((s) => (p.level[s] ? (CEFR_LEVELS.indexOf(p.level[s]!) + 1) / 6 : null)) }] : []),
                ...(hasSkillData ? [{ label: 'accuracy', color: 'var(--c-accent)', values: SKILLS.map((s) => skillAcc[s]) }] : []),
              ]} />
              <Legend items={[
                ...(p.level.overall ? [{ label: `${t('common.level')} (A1–C2)`, color: 'var(--c-text-3)' }] : []),
                ...(hasSkillData ? [{ label: `${t('progress.accuracy')} · ${t('common.days', { n: 30 })}`, color: 'var(--c-accent)' }] : []),
              ]} />
            </>
          ) : <NoData />}
        </section>
        <section className="card stack">
          <div className="section-head" style={{ marginBottom: 0 }}><h2 className="section-title">{t('progress.mastery')}</h2></div>
          {Object.values(mastery).some((v) => v > 0) ? (
            <Distribution ariaLabel={t('progress.mastery')} segments={(Object.keys(mastery) as Array<keyof typeof mastery>).map((k) => ({ label: t(`mastery.${k}`), value: mastery[k], color: bandColors[k] }))} />
          ) : <NoData />}
          <div className="section-head" style={{ marginBottom: 0, marginTop: 'var(--space-4)' }}><h2 className="section-title">{t('progress.calendar')}</h2></div>
          {cal.some((c) => c.value > 0) ? <CalendarHeatmap ariaLabel={t('progress.calendar')} days={cal} title={(d) => `${d.date}: ${d.value} ${t('common.min')}`} /> : <NoData />}
        </section>
      </div>

      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('progress.heatmap')}</h2><Link to="/practice/map">{t('practice.map')}</Link></div>
        <div className="kmap" style={{ gridTemplateColumns: `minmax(110px, 1.9fr) repeat(${CEFR_LEVELS.length}, 1fr)` }}>
          <span />
          {CEFR_LEVELS.map((l) => <span key={l} className="kmap-head">{l}</span>)}
          {CATEGORIES.filter((c) => c !== 'grammar').map((c) => (
            <HeatRow key={c} label={<><CategoryIcon category={c} />{t(`cat.${c}`)}</>} values={CEFR_LEVELS.map((l) => {
              const ws = words.words.filter((w) => w.level === l && w.categories.includes(c))
              const st = ws.map((w) => stateMap.get(w.id)).filter((s) => s?.introducedAt)
              if (!ws.length) return undefined
              return st.length ? Math.round(st.reduce((a, s) => a + learningScore(s!, now).score, 0) / st.length) : null
            })} />
          ))}
        </div>
      </section>

      <div className="grid grid-2">
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('progress.weekly')}</h2></div>
          {weeks.some((w) => w.value) ? <BarChart ariaLabel={t('progress.weekly')} color="var(--c-accent)" bars={weeks.map((w) => ({ label: w.label, value: w.value }))} /> : <NoData />}
        </section>
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('progress.monthly')}</h2></div>
          {months.some((w) => w.newWords) ? <BarChart ariaLabel={t('progress.monthly')} color="var(--c-vocabulary)" bars={months.map((w) => ({ label: w.label, value: w.newWords }))} /> : <NoData />}
        </section>
      </div>

      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('progress.topMistakes')}</h2><Link to="/practice/mistakes">{t('practice.mistakes')}</Link></div>
        {missedWords.length || missedTopics.length ? (
          <div className="list">
            {missedTopics.map((x) => (
              <div key={x.topic} className="list-row"><span className="badge" style={{ background: 'color-mix(in srgb, var(--c-grammar) 14%, var(--c-surface))', color: 'var(--c-grammar)' }}>{t('skill.grammar')}</span><span className="grow">{content.grammarTopics.find((g) => g.id === x.topic)?.title}</span><span className="num subtle">{x.errors}×</span></div>
            ))}
            {missedWords.map((x) => {
              const w = words.byId.get(x.wordId)
              return w ? <Link key={x.wordId} to={`/words/${x.wordId}`} className="list-row list-row-link"><LevelBadge level={w.level} /><span className="grow">{w.word} <span className="muted">· {w.tr}</span></span><span className="num subtle">{x.errors}×</span></Link> : null
            })}
          </div>
        ) : <NoData />}
      </section>

      <GradeShadow key={p.id} profileId={p.id} />
    </div>
  )
}

function HeatRow({ label, values }: { label: ReactNode; values: Array<number | null | undefined> }) {
  return (
    <>
      <span className="kmap-row-label">{label}</span>
      {values.map((v, i) => v === undefined ? <span key={i} /> : v === null ? <span key={i} className="kmap-cell empty-cell">·</span> : (
        <span key={i} className="kmap-cell" style={{ background: `color-mix(in srgb, var(--c-success) ${Math.round(15 + v * 0.75)}%, var(--c-surface))`, color: v > 55 ? '#fff' : 'var(--c-text)' }}>{v}</span>
      ))}
    </>
  )
}
