import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Word } from '../../content/schema'
import { allWordsFor, getStates, graduateWord, markIntroduced, recordAnswer } from '../../db/repo'
import { buildLoopQueue, graduationRating, LAST_STAGE, questionForStep, requeueFailed, STAGES, type LoopStep } from '../../engine/learningLoop'
import type { Question } from '../../engine/questions/types'
import { selectNewWords } from '../../engine/wordSelection'
import { useLang, useProfile, useT } from '../../state/hooks'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { WordDetails, WordHeading } from './WordFace'
import { EmptyState } from '../../components/ui'
import { dateKey } from '../../lib/date'
import { db } from '../../db/db'
import { learningErrors } from '../../db/learningErrors'
import type { StringKey } from '../../i18n'

interface Loaded { words: Map<string, Word>; pool: Word[]; queue: LoopStep[] }

export function LearnSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [params] = useSearchParams()
  const [data, setData] = useState<Loaded | null>(null)
  const [queue, setQueue] = useState<LoopStep[]>([])
  const [question, setQuestion] = useState<Question | null>(null)
  const [errors, setErrors] = useState<Record<string, number>>({})
  const [doneSteps, setDoneSteps] = useState(0)
  const [answered, setAnswered] = useState({ n: 0, ok: 0 })
  const [graduated, setGraduated] = useState<string[]>([])
  const lastCorrect = useRef(false)
  const busy = useRef(false)

  // Load: resume unfinished words first, then pick new ones
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [pool, states, today] = await Promise.all([allWordsFor(p.id), getStates(p.id), db.dailyStats.get([p.id, dateKey()])])
      const stateMap = new Map(states.map((s) => [s.wordId, s]))
      const byId = new Map(pool.map((w) => [w.id, w]))
      const focusId = params.get('word')
      const resume = states.filter((s) => s.status === 'learning' && !s.card && byId.has(s.wordId)).slice(0, 5)
      const requested = Number(params.get('n')) || Math.max(3, p.settings.newWordsPerDay - (today?.newWords ?? 0))
      const batch = Math.min(6, Math.max(1, requested))
      const fresh = selectNewWords(pool, stateMap, p.level.vocabulary, p.settings.focusCategories, Math.max(0, batch - resume.length))
      let ids = [...resume.map((s) => s.wordId), ...fresh.map((w) => w.id)]
      if (focusId && byId.has(focusId)) ids = [focusId, ...ids.filter((x) => x !== focusId)].slice(0, batch)
      const fromStage = Object.fromEntries(resume.map((s) => [s.wordId, s.stage]))
      const q = buildLoopQueue(ids, fromStage)
      const priorErrors = await learningErrors(p.id, resume)
      if (!cancelled) {
        setErrors(priorErrors)
        setData({ words: byId, pool, queue: q })
        setQueue(q)
      }
    })()
    return () => { cancelled = true }
  }, [p.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = queue[0]
  const word = step && data ? data.words.get(step.wordId) : undefined

  useEffect(() => {
    if (!step || !word || !data) { setQuestion(null); return }
    setQuestion(step.stage === 0 ? null : questionForStep(word, step.stage, { pool: data.pool, lang }))
  }, [step, word, data, lang])

  const total = useMemo(() => (data ? data.queue.length : 1), [data])

  const advance = useCallback(async (ok: boolean) => {
    if (!step || busy.current) return
    busy.current = true
    try {
      let next = queue.slice(1)
      if (!ok) next = requeueFailed(next, step)
      else {
        setDoneSteps((d) => d + 1)
        // Progress is saved in the background; a storage error must never block the session.
        const save = step.stage >= LAST_STAGE
          ? graduateWord(p.id, step.wordId, graduationRating(errors[step.wordId] ?? 0)).then(() => setGraduated((g) => [...g, step.wordId]))
          : markIntroduced(p.id, step.wordId, step.stage + 1)
        await save.catch((e: unknown) => console.error('save failed', e))
      }
      setQueue(next)
    } finally {
      lastCorrect.current = false
      busy.current = false
    }
  }, [queue, step, errors, p.id])

  if (!data) return <div className="session" />
  if (data.queue.length === 0) {
    return (
      <SessionFrame progress={0} confirmExit={false}>
        <EmptyState title={t('learn.title')}>{t('learn.noNew')}</EmptyState>
      </SessionFrame>
    )
  }
  if (!step || !word) {
    const acc = answered.n ? Math.round((answered.ok / answered.n) * 100) : 100
    return (
      <SessionSummary title={t('session.summary')} lines={[t('session.summaryLearned', { n: graduated.length }), t('session.summaryAccuracy', { n: acc })]}>
        <div className="card list">
          {graduated.map((id) => {
            const w = data.words.get(id)
            return w ? <div key={id} className="list-row"><strong className="grow">{w.word}</strong><span className="muted">{w.tr}</span></div> : null
          })}
        </div>
      </SessionSummary>
    )
  }

  const stageKey = `stage.${STAGES[step.stage]?.key ?? 'present'}` as StringKey
  return (
    <SessionFrame progress={doneSteps / total} count={`${doneSteps}/${total}`}>
      <div className="row-between">
        <span className="stage-tag">{t(stageKey)} · {step.stage}/{LAST_STAGE}</span>
        <span className="badge badge-level">{word.level}</span>
      </div>
      {step.stage === 0 ? (
        <div className="present fade-in" key={`p-${word.id}`}>
          <WordHeading w={word} autoPlay={p.settings.autoPlayAudio} />
          <div className="card card-pad-lg"><WordDetails w={word} /></div>
          <button className="btn btn-primary btn-lg btn-block" autoFocus onClick={() => void advance(true)}>{t('session.gotIt')}</button>
        </div>
      ) : question ? (
        <QuestionView
          key={question.uid}
          q={question}
          onAnswer={(r) => {
            lastCorrect.current = r.correct
            setAnswered((a) => ({ n: a.n + 1, ok: a.ok + (r.correct ? 1 : 0) }))
            if (!r.correct) setErrors((e) => ({ ...e, [step.wordId]: (e[step.wordId] ?? 0) + 1 }))
            void recordAnswer(p.id, question, r, 'learn')
          }}
          onContinue={() => void advance(lastCorrect.current)}
        />
      ) : null}
    </SessionFrame>
  )
}
