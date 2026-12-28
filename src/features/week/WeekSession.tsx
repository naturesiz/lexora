import { useEffect, useMemo, useRef, useState } from 'react'
import { content } from '../../content/study'
import type { WeekSet, Word } from '../../content/schema'
import { allWordsFor, answerWeek, finishWeekDay, getStates } from '../../db/repo'
import { storyTokens } from '../../engine/storyRecall'
import {
  activeWeek, dayQuestion, dayWords, repeatStep, WEEK_DAYS, weekGroup, weekQuestion, weekSteps, type WeekStatus, type WeekStep,
} from '../../engine/week'
import { shuffle } from '../../engine/random'
import { dateKey } from '../../lib/date'
import { EmptyState } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { MemoryScene } from '../learn/MemoryScene'
import { WordDetails, WordHeading } from '../learn/WordFace'
import { Paragraph } from '../practice/Paragraph'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { useSessionSave } from '../session/useSessionSave'

interface Data { week: WeekStatus; set?: WeekSet; pool: Word[]; byId: Map<string, Word>; total: number; words: number; today: string }

/** One day of the active set. Words written before a break are not asked again the same day. */
export default function WeekSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [data, setData] = useState<Data | null | undefined>()
  const [queue, setQueue] = useState<WeekStep[]>([])
  const [missed, setMissed] = useState<ReadonlySet<string>>(new Set())
  const right = useRef(false)
  const save = useSessionSave()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [pool, rows] = await Promise.all([allWordsFor(p.id), getStates(p.id)])
      const today = dateKey()
      const week = activeWeek(rows, today)
      const byId = new Map(pool.map(w => [w.id, w]))
      const mine = rows.filter(s => week?.ids.includes(s.wordId) && s.status !== 'suspended' && byId.has(s.wordId))
      if (cancelled) return
      if (!week || week.today || !mine.length) return setData(null)
      const set = content.weeks.find(s => weekGroup(s.words) === week.group)
      const steps = weekSteps(week.done, shuffle(mine.map(s => s.wordId)), !!set, new Set(mine.filter(s => s.week?.wrote === today).map(s => s.wordId)))
      setData({ week, set, pool, byId, total: steps.length, words: mine.length, today })
      setMissed(new Set(mine.filter(s => s.week?.missed === today).map(s => s.wordId)))
      setQueue(steps)
      // The app was closed after the last answer, before the day was saved.
      if (!steps.length) await finishWeekDay(p.id, week.group, today)
    })()
    return () => { cancelled = true }
  }, [p.id])

  const step = queue[0]
  const word = step?.wordId ? data?.byId.get(step.wordId) : undefined
  const question = useMemo(() => data && step && word && step.kind !== 'meet'
    ? weekQuestion(word, data.week.done, step.kind, { pool: data.pool, lang }, data.set, data.byId) : null, [step, word, data, lang])

  if (data === undefined) return <div className="session" />
  if (!data) return <SessionFrame progress={0} confirmExit={false} exitTo="/week"><EmptyState title={t('week.nothing')} /></SessionFrame>

  const { week, set } = data
  const day = week.done
  /** The last step also closes the day, in the same save. */
  const next = (rest: WeekStep[]) => {
    if (rest.length) return setQueue(rest)
    void save.run(async () => {
      await finishWeekDay(p.id, week.group, data.today)
      setQueue([])
    })
  }
  if (!step) {
    return <SessionSummary title={t(day + 1 === WEEK_DAYS ? 'week.setDone' : 'week.dayDone', { n: day + 1 })} to="/week"
      lines={[t('lasting.firstTry', { n: data.words - missed.size, m: data.words }), t(day + 1 === WEEK_DAYS ? 'week.nextSet' : 'week.tomorrow')]} />
  }

  const done = data.total - queue.length
  return (
    <SessionFrame progress={done / data.total} count={`${done}/${data.total}`} exitTo="/week">
      {save.notice}
      <span className="stage-tag">{t('week.dayOf', { n: day + 1 })} · {t(`week.step.${step.kind}`)}</span>
      {step.kind === 'read' && set ? <Reading set={set} day={day} byId={data.byId} onDone={() => next(queue.slice(1))} />
        : question ? (
          <QuestionView key={question.uid} q={question} blocked={save.blocked} onUnavailable={() => next(queue.slice(1))}
            onAnswer={r => void save.run(async () => {
              await answerWeek(p.id, question, r, step.kind === 'write', data.today)
              right.current = r.correct && !r.hintUsed
              if (!right.current && step.kind === 'write') setMissed(x => new Set(x).add(step.wordId!))
            })}
            onContinue={() => right.current ? next(queue.slice(1)) : setQueue(repeatStep(queue.slice(1), step))} />
        ) : word && (
          <div className="stack-lg" key={word.id}>
            <WordHeading w={word} autoPlay={p.settings.autoPlayAudio} focus />
            <WordDetails w={word} compact />
            <MemoryScene word={word} />
            <button className="btn btn-primary btn-lg btn-block" onClick={() => next(queue.slice(1))}>{t('common.continue')}</button>
          </div>
        )}
    </SessionFrame>
  )
}

/** The text of the day, then one question about it. The text stays in view. */
function Reading({ set, day, byId, onDone }: { set: WeekSet; day: number; byId: Map<string, Word>; onDone: () => void }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const save = useSessionSave()
  const [ask, setAsk] = useState(false)
  const text = set.days[day]!
  const tokens = useMemo(() => storyTokens({ paragraphs: [text.text], words: dayWords(set, day, byId) }, byId)[0] ?? [], [set, text, day, byId])
  const q = useMemo(() => dayQuestion(set, day, lang), [set, day, lang])
  return (
    <div className="stack-lg">
      <h1 className="section-title" lang="en">{set.title} · {day + 1}/{WEEK_DAYS}</h1>
      <article className="stack story-text"><Paragraph text={text.text} tokens={tokens} tr={text.tr} /></article>
      {save.notice}
      {ask && q ? <QuestionView key={q.uid} q={q} blocked={save.blocked} onContinue={onDone}
        onAnswer={r => void save.run(() => answerWeek(p.id, q, r, false))} />
        : <button className="btn btn-primary btn-lg btn-block" onClick={() => setAsk(true)}>{t('stories.questions')}</button>}
    </div>
  )
}
