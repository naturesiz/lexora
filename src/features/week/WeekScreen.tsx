import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { content } from '../../content/study'
import type { WeekSet, Word } from '../../content/schema'
import type { WordState } from '../../db/types'
import { startWeek, stopWeek } from '../../db/repo'
import { WEEK_DAYS, weekGroup, weekResult, weekSets, type WeekStatus } from '../../engine/week'
import { openSets, wordsForWeek } from '../../engine/weekWords'
import { dateKey } from '../../lib/date'
import { Art, DayDots } from '../../components/art'
import { ConfirmDialog, LevelBadge, PageHeader } from '../../components/ui'
import { useLang, useProfile, useT, useWords, useWordStates } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'

type Bank = { words: Word[]; byId: Map<string, Word> }
const setOf = (group: string) => content.weeks.find(s => weekGroup(s.words) === group)

export default function WeekScreen() {
  const t = useT()
  const p = useProfile()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  if (!words || !states) return null
  const weeks = weekSets([...states.values()], dateKey())
  const active = weeks.find(w => !w.finished)
  const finished = weeks.filter(w => w.finished)
  return (
    <div className="page rise-in">
      <PageHeader title={t('week.title')} subtitle={t('week.subtitle')} />
      {active ? <Active week={active} words={words} /> : <Chooser words={words} states={states} />}
      <section className="card stack">
        <div className="section-head"><h2 className="section-title">{t('week.plan')}</h2></div>
        <ol className="lasting-steps">
          {Array.from({ length: WEEK_DAYS }, (_, i) => (
            <li key={i} aria-current={active && !active.today && active.done === i ? 'step' : undefined}
              className={active && active.done > i ? 'subtle' : undefined}>{t(`week.day${i + 1}` as 'week.day1')}</li>
          ))}
        </ol>
        <p className="muted">{t('week.rule')}</p>
      </section>
      {finished.length > 0 && (
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('week.finished')}</h2></div>
          <div className="list">
            {finished.map(w => {
              const r = weekResult([...states.values()], w.group)
              return (
                <div key={w.group} className="list-row">
                  <div className="grow"><Names ids={w.ids} words={words} />
                    <div className="subtle">{t('week.result', { n: r.recalled, m: r.total })}</div></div>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function Names({ ids, words }: { ids: string[]; words: Bank }) {
  return <strong lang="en">{ids.map(id => words.byId.get(id)?.word ?? id).join(' · ')}</strong>
}

function Active({ week, words }: { week: WeekStatus; words: Bank }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const [ask, setAsk] = useState(false)
  const set = setOf(week.group)
  return (
    <section className="card card-art hero">
      <div className="card-body stack">
        <h2 className="section-title">{week.today ? t('week.doneToday') : t('week.dayOf', { n: week.done + 1 })}</h2>
        <DayDots done={week.done} total={WEEK_DAYS} label={t('week.title')} />
        {set && <div><span lang="en">{set.title}</span> {lang === 'tr' && <span className="muted">{set.titleTr}</span>}</div>}
        <Names ids={week.ids} words={words} />
        {week.today ? <p className="muted">{t('week.tomorrow')}</p>
          : <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/session/week')}>{t('week.start', { n: week.done + 1 })}</button>}
        <button className="btn btn-ghost btn-sm" onClick={() => setAsk(true)}>{t('week.stop')}</button>
      </div>
      <Art name="lasting" />
      <ConfirmDialog open={ask} onClose={() => setAsk(false)} danger confirmLabel={t('week.stop')} title={t('week.stop')}
        body={t('week.stopText')} onConfirm={() => void stopWeek(p.id, week.group)} />
    </section>
  )
}

function Chooser({ words, states }: { words: Bank; states: Map<string, WordState> }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const save = useSessionSave()
  const sets = openSets(content.weeks, states, p.level.vocabulary)
  const free = wordsForWeek(words.words, content.weeks, states, p.level.vocabulary, p.settings.focusCategories)
  const begin = (ids: string[]) => void save.run(async () => {
    await startWeek(p.id, weekGroup(ids))
    navigate('/session/week')
  })
  const about = (s: WeekSet) => lang === 'tr' ? `${s.title} · ${s.titleTr}` : s.title
  const row = (key: string, list: Word[], title: string, level = list[0]?.level) => (
    <div key={key} className="list-row">
      <div className="grow stack-sm">
        <div className="row wrap"><strong lang="en">{list.map(w => w.word).join(' · ')}</strong>{level && <LevelBadge level={level} />}</div>
        <span className="muted">{list.map(w => w.tr).join(' · ')}</span>
        <span className="subtle">{title}</span>
      </div>
      <button className="btn btn-secondary" disabled={save.blocked} aria-label={`${t('common.start')}: ${list.map(w => w.word).join(', ')}`}
        onClick={() => begin(list.map(w => w.id))}>{t('common.start')}</button>
    </div>
  )
  return (
    <section className="card">
      <div className="section-head"><h2 className="section-title">{t('week.choose')}</h2></div>
      {save.notice}
      <div className="list">
        {sets.map(s => row(s.id, s.words.flatMap(id => words.byId.get(id) ?? []), about(s), s.level))}
        {free.length > 0 && row('free', free, t('week.free'))}
      </div>
    </section>
  )
}
