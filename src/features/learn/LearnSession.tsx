import { MemoryScene } from './MemoryScene'
import { useEffect, useMemo, useRef, useState } from 'react'
import { naturePlan, natureRoute } from '../../engine/studyMode'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { Word } from '../../content/schema'
import { allWordsFor, getStates, graduateWord, markIntroduced, recordAnswer } from '../../db/repo'
import { buildLoopQueue, graduationRating, LAST_STAGE, questionForStep, requeueFailed, STAGES, type LoopStep } from '../../engine/learningLoop'
import { LINK_STAGE, memoryLink, natureQuestion, NATURE_LAST } from '../../engine/naturePractice'
import { isUnfinished, selectNewWords } from '../../engine/wordSelection'
import { useLang, useProfile, useT } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { WordDetails, WordHeading } from './WordFace'
import { EmptyState } from '../../components/ui'
import { dateKey } from '../../lib/date'
import { learningErrors } from '../../db/learningErrors'
import type { StringKey } from '../../i18n'

interface Loaded { words: Map<string, Word>; pool: Word[]; queue: LoopStep[] }

export function LearnSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const nature = p.settings.learningMode === 'nature'
  const [params] = useSearchParams()
  const [data, setData] = useState<Loaded | null>(null)
  const [queue, setQueue] = useState<LoopStep[]>([])
  const lastStage = nature ? NATURE_LAST : LAST_STAGE
  const [errors, setErrors] = useState<Record<string, number>>({})
  const [doneSteps, setDoneSteps] = useState(0)
  const [answered, setAnswered] = useState({ n: 0, ok: 0 })
  const [graduated, setGraduated] = useState<string[]>([])
  const lastCorrect = useRef(false)
  const save = useSessionSave()

  // Load: resume unfinished words first, then pick new ones
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [pool, states] = await Promise.all([allWordsFor(p.id), getStates(p.id)])
      const stateMap = new Map(states.map((s) => [s.wordId, s]))
      const byId = new Map(pool.map((w) => [w.id, w]))
      const focusId = params.get('word')
      const schedule = nature ? naturePlan(states, byId, dateKey(), pool.length) : null
      if (schedule?.pending.length) {
        if (!cancelled) navigate(natureRoute, { replace: true })
        return
      }
      const requested = Math.floor(Number(params.get('n'))) || 3
      const batch = Math.min(schedule?.remaining ?? 6, Math.max(1, requested))
      const resume = states.filter((s) => isUnfinished(s) && byId.has(s.wordId)).slice(0, batch)
      const fresh = selectNewWords(pool, stateMap, p.level.vocabulary, p.settings.focusCategories, Math.max(0, batch - resume.length))
      let ids = [...resume.map((s) => s.wordId), ...fresh.map((w) => w.id)]
      if (focusId && (!nature || !stateMap.get(focusId)?.card) && byId.has(focusId) && stateMap.get(focusId)?.status !== 'suspended') ids = [focusId, ...ids.filter((x) => x !== focusId)].slice(0, batch)
      const fromStage = Object.fromEntries(resume.map((s) => [s.wordId, s.stage]))
      const q = buildLoopQueue(ids, fromStage, lastStage)
      const priorErrors = await learningErrors(p.id, resume)
      if (!cancelled) {
        setErrors(priorErrors)
        setData({ words: byId, pool, queue: q })
        setQueue(q)
      }
    })()
    return () => { cancelled = true }
  }, [p.id, params, nature]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = queue[0]
  const word = step && data ? data.words.get(step.wordId) : undefined

  const question = useMemo(() => {
    if (!step || !word || !data || !step.stage) return null
    return (nature ? natureQuestion : questionForStep)(word, step.stage, { pool: data.pool, lang })
  }, [step, word, data, lang, nature])

  const total = useMemo(() => (data ? data.queue.length : 1), [data])

  function advance(ok: boolean) {
    if (!step) return
    if (ok) setDoneSteps(d => d + 1)
    const remaining = queue.slice(1)
    setQueue(ok ? remaining : requeueFailed(remaining, step))
    lastCorrect.current = false
  }

  if (!data) return <div className="session" />
  if (data.queue.length === 0) {
    return (
      <SessionFrame progress={0} confirmExit={false}>
        <EmptyState title={t('learn.title')}>{nature ? t('method.complete') : t('learn.noNew')}</EmptyState>
      </SessionFrame>
    )
  }
  if (!step || !word) {
    const acc = answered.n ? Math.round((answered.ok / answered.n) * 100) : 100
    return (
      <SessionSummary title={t('session.summary')} lines={[t('session.summaryLearned', { n: graduated.length }), t('session.summaryAccuracy', { n: acc }), ...(nature ? [t('nature.summary')] : [])]}>
        <div className="card list">
          {graduated.map((id) => {
            const w = data.words.get(id)
            return w ? <div key={id} className="list-row"><strong className="grow">{w.word}</strong><span className="muted">{w.tr}</span></div> : null
          })}
        </div>
        {nature && graduated.length > 0 && <button className="btn btn-secondary btn-block" onClick={() => navigate('/session/writing', { replace: true })}>{t('writing.title')}</button>}
      </SessionSummary>
    )
  }

  const link = nature && !step.stage ? memoryLink(word) : null
  const stageKey = step.stage === LINK_STAGE ? 'nature.link' : step.stage === NATURE_LAST ? 'nature.final' :
    `stage.${STAGES[step.stage]?.key ?? 'present'}` as StringKey
  return (
    <SessionFrame progress={doneSteps / total} count={`${doneSteps}/${total}`}>
      {save.notice}
      <div className="row-between">
        <span className="stage-tag">{t(stageKey)} · {step.stage}/{lastStage}</span>
        <span className="badge badge-level">{word.level}</span>
      </div>
      {step.stage === 0 ? (
        <div className="present fade-in" key={`p-${word.id}`}>
          <WordHeading w={word} focus={nature} autoPlay={p.settings.autoPlayAudio} />
          {nature && <MemoryScene word={word} />}
          {link && <div className="card card-pad-lg stack-sm">
            <strong>{t('nature.link')}</strong>
            <div>{t(`nature.${link.kind}`, { text: link.text })}</div>
          </div>}
          <div className="card card-pad-lg"><WordDetails w={word} /></div>
          <button className="btn btn-primary btn-lg btn-block" autoFocus={!nature} disabled={save.blocked} onClick={() => void save.run(async () => {
            await markIntroduced(p.id, step.wordId, 1)
            advance(true)
          })}>{t('session.gotIt')}</button>
        </div>
      ) : question ? (
        <QuestionView
          key={question.uid}
          onUnavailable={() => void save.run(async () => {
            await markIntroduced(p.id, step.wordId, step.stage + 1)
            advance(true)
          })}
          q={question}
          blocked={save.blocked}
          onAnswer={r => void save.run(async () => {
            const last = step.stage >= lastStage
            await recordAnswer(p.id, question, r, 'learn', async () => {
              if (!r.correct) return
              if (last) await graduateWord(p.id, step.wordId, graduationRating(errors[step.wordId] ?? 0), nature)
              // Both closing rounds share checkpoint 7 so v3 backups remain compatible.
              else if (step.stage < LINK_STAGE) await markIntroduced(p.id, step.wordId, step.stage + 1)
            })
            lastCorrect.current = r.correct
            setAnswered(a => ({ n: a.n + 1, ok: a.ok + (r.correct ? 1 : 0) }))
            if (!r.correct) setErrors(e => ({ ...e, [step.wordId]: (e[step.wordId] ?? 0) + 1 }))
            else if (last) setGraduated(g => [...g, step.wordId])
          })}
          onContinue={() => advance(lastCorrect.current)} />
      ) : null}
    </SessionFrame>
  )
}
