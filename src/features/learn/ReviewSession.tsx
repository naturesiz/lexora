import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../../db/db'
import { isUnaidedRecall } from '../../engine/gradeShadow'
import { lastWordKinds } from '../../engine/lastWordKinds'
import { naturePlan, natureRest } from '../../engine/studyMode'
import { natureRecall, natureSupport, type Support } from '../../engine/natureReview'
import { DAY_MS, dateKey } from '../../lib/date'
import { Link, useSearchParams } from 'react-router-dom'
import type { Word } from '../../content/schema'
import { allWordsFor, dueStates, getStates, recordAnswer, reviewWord } from '../../db/repo'
import type { QuestionKind, WordState } from '../../db/types'
import { formatInterval, previewIntervals, type ReviewRating } from '../../engine/fsrs'
import { reviewGrade } from '../../db/reviewGrade'
import { useActiveTimer } from '../session/useActiveTimer'
import { reviewKinds } from '../../engine/learningLoop'
import { memoryRadar, plannedRadar } from '../../engine/memoryRadar'
import { firstAvailable } from '../../engine/questions/generate'
import type { AnswerResult, Question } from '../../engine/questions/types'
import { shuffle } from '../../engine/random'
import { EmptyState } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { Flashcard } from './Flashcard'

const MAX_PER_SESSION = 40
const ratings = [
  { r: 1, key: 'again' }, { r: 2, key: 'hard' }, { r: 3, key: 'good' }, { r: 4, key: 'easy' },
] as const

/**
 * Spaced review.
 *  mode=cards  — flashcards with self-rating (Again / Hard / Good / Easy)
 *  mode=quiz   — active recall: a question targeting the word’s weakest Word DNA channel;
 *                the objective result becomes the FSRS rating.
 *  source=due (default) | radar (fading words not yet due)
 */
export function ReviewSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [params] = useSearchParams()
  // Settings can change during the review. The method applies to the next one.
  const [natureMode] = useState(p.settings.learningMode === 'nature')
  const nature = natureMode && params.get('source') === 'nature'
  const [newCount, setNewCount] = useState(0)
  const planned = params.has('n')
  const limit = Math.min(MAX_PER_SESSION, Math.max(1, Math.floor(Number(params.get('n'))) || MAX_PER_SESSION))
  const mode = nature || params.get('mode') === 'quiz' ? 'quiz' : 'cards'
  const source = params.get('source') === 'radar' ? 'radar' : 'due'
  const [items, setItems] = useState<Array<{ s: WordState; w: Word; previous?: QuestionKind; proven?: boolean; support?: Support }> | null>(null)
  const [pool, setPool] = useState<Word[]>([])
  const [excluded, setExcluded] = useState(0)
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [question, setQuestion] = useState<Question | null>(null)
  const [stats, setStats] = useState({ correct: 0, independent: 0, hints: 0, counts: { 1: 0, 2: 0, 3: 0, 4: 0 } })
  const objective = mode === 'quiz' || source === 'radar'
  const timer = useActiveTimer(items?.[i]?.s.wordId)
  const answer = useRef<AnswerResult | null>(null)
  const { run, blocked, notice } = useSessionSave()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const words = await allWordsFor(p.id)
      const byId = new Map(words.map((w) => [w.id, w]))
      let states: WordState[]
      if (nature) {
        const all = await getStates(p.id)
        const seen = new Set(all.filter(s => s.card || s.status === 'suspended').map(s => s.wordId))
        const schedule = naturePlan(all, byId, dateKey(), words.filter(w => !seen.has(w.id)).length, natureRest(p.settings))
        states = schedule.pending
        setNewCount(schedule.remaining)
      } else if (source === 'radar') {
        const all = await getStates(p.id)
        const now = Date.now()
        const sm = new Map(all.map((s) => [s.wordId, s]))
        const radar = memoryRadar(all.filter(s => byId.has(s.wordId)), now)
        const pts = planned ? plannedRadar(radar, sm, now) : radar.filter(x => x.zone !== 'safe')
        states = pts.slice(0, planned ? limit : 12).map((x) => sm.get(x.wordId)).filter((s): s is WordState => !!s)
      } else {
        states = (await dueStates(p.id)).filter(s => s.card && byId.has(s.wordId)).sort((a, b) => a.due - b.due).slice(0, limit)
        // light shuffle within chunks of 5 so order is not predictable but overdue still comes first
        states = states.reduce<WordState[][]>((acc, s, k) => { (acc[Math.floor(k / 5)] ??= []).push(s); return acc }, []).flatMap((c) => shuffle(c))
      }
      const now = Date.now()
      const support = nature && states.length ? natureSupport(p.id, await db.attempts.where('[profileId+at]')
        .between([p.id, now - 90 * DAY_MS], [p.id, now], true, true).reverse().limit(600).toArray(), now) : null
      const recent = objective && !nature ? lastWordKinds(await db.attempts.where('[profileId+at]')
        .between([p.id, 0], [p.id, Infinity], true).reverse().limit(120).toArray()) : null
      const proven = new Set<string>()
      if (objective && !nature) await Promise.all(states.map(async s => {
        const last = await db.attempts.where('[profileId+wordId+at]')
          .between([p.id, s.wordId, 0], [p.id, s.wordId, Infinity], true).reverse().filter(a => a.context === 'review').first()
        if (isUnaidedRecall(last)) proven.add(s.wordId)
      }))
      if (cancelled) return
      setPool(words)
      setItems(states.flatMap(s => {
        const w = byId.get(s.wordId)
        return w ? [{ s, w, previous: recent?.get(s.wordId), proven: proven.has(s.wordId), support: support?.get(s.wordId) }] : []
      }))
    })()
    return () => { cancelled = true }
  }, [p.id, source, nature, limit, planned, objective])

  const cur = items?.[i]
  useEffect(() => {
    setFlipped(false)
    if (cur && nature) setQuestion(natureRecall(cur.w, { pool, lang }, cur.support))
    else if (cur && objective) setQuestion(firstAvailable(cur.w, reviewKinds(cur.s.dna, !!cur.proven, Math.random, cur.previous), { pool, lang }))
    else setQuestion(null)
  }, [cur?.s.wordId, i, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const rate = useCallback((value: ReviewRating | AnswerResult) => {
    if (!cur) return
    const elapsed = timer.current.read(performance.now()).ms
    const response = typeof value === 'number' ? undefined : value
    void run(async () => {
      let rating: ReviewRating
      if (typeof value !== 'number') {
        if (!question) return
        rating = await reviewGrade(p.id, question, value)
        await recordAnswer(p.id, question, value, 'review',
          () => reviewWord(p.id, cur.s.wordId, rating, elapsed, nature,
            question.kind === 'recall-typed' && value.correct && value.unassisted === true), nature ? cur.s.natureDay : undefined)
      } else {
        rating = value
        await reviewWord(p.id, cur.s.wordId, rating, elapsed, nature)
      }
      setStats(s => ({
        independent: s.independent + Number(question?.kind === 'recall-typed' && response?.correct && response.unassisted === true),
        hints: s.hints + Number(response?.hintUsed === true),
        correct: s.correct + Number(response?.correct ?? false),
        counts: { ...s.counts, [rating]: s.counts[rating] + 1 },
      }))
      answer.current = null
      setI(x => x + 1)
    })
  }, [cur, p.id, question, run, nature, timer])

  // Keyboard: space flips, 1–4 rate
  useEffect(() => {
    if (objective || question || !cur) return
    const h = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
      if (flipped && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as ReviewRating)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [question, cur, flipped, rate, objective])

  if (!items) return <div className="session" />
  if (items.length === 0) {
    return <SessionFrame progress={0} confirmExit={false}><EmptyState title={t('learn.reviewNone')} /></SessionFrame>
  }
  if (!cur) {
    const scored = i - excluded
    const lines = [t('session.summaryReviewed', { n: scored })]
    if (excluded) lines.push(t('audio.excluded', { n: excluded }))
    if (objective && scored) lines.push(t('session.summaryAccuracy', { n: Math.round(stats.correct / scored * 100) }))
    if (nature && scored) lines.push(t('nature.recallSummary', { n: stats.independent, hints: stats.hints }))
    if (!objective) lines.push(t('session.selfRating'), ...ratings.map(({ key, r }) => `${t(`flash.${key}`)} · ${stats.counts[r]}`))
    return <SessionSummary title={t('session.summary')} lines={lines}>
      {nature && newCount > 0 && <Link className="btn btn-secondary btn-block" to="/session/learn">{t('learn.startNew', { n: newCount })}</Link>}
    </SessionSummary>
  }

  const progress = i / items.length
  const count = `${i}/${items.length}`

  if (question) {
    return (
      <SessionFrame progress={progress} count={count}>
        {notice}
        {nature && <div className="stage-tag">{t('nature.previous')}</div>}
        <QuestionView key={question.uid} q={question} blocked={blocked}
          onUnavailable={() => {
            setExcluded(n => n + 1)
            setI(n => n + 1)
          }}
          onAnswer={r => { answer.current = r }}
          onContinue={() => {
            const r = answer.current
            if (r) rate(r)
          }} />
      </SessionFrame>
    )
  }

  if (objective) return <div className="session" />
  const preview = cur.s.card ? previewIntervals(cur.s.card) : null
  return (
    <SessionFrame progress={progress} count={count}
      footer={blocked ? null : flipped ? (
        <div className="rating-bar fade-in">
          {ratings.map(({ r, key }) => (
            <button key={key} className={`rating rating-${key}`} onClick={() => void rate(r)}>
              {t(`flash.${key}`)}
              <small>{preview ? formatInterval(preview[r], lang) : ''} <span className="kbd">{r}</span></small>
            </button>
          ))}
        </div>
      ) : (
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setFlipped(true)}>{t('flash.showAnswer')}</button>
      )}>
      {notice}
      <Flashcard w={cur.w} flipped={flipped} onFlip={() => setFlipped((f) => !f)} autoPlay={p.settings.autoPlayAudio} />
    </SessionFrame>
  )
}
