import { useCallback, useEffect, useRef, useState } from 'react'
import { naturePlan } from '../../engine/studyMode'
import { dateKey } from '../../lib/date'
import { Link, useSearchParams } from 'react-router-dom'
import type { Word } from '../../content/schema'
import { allWordsFor, dueStates, getStates, recordAnswer, reviewWord } from '../../db/repo'
import type { WordState } from '../../db/types'
import { formatInterval, previewIntervals, type ReviewRating } from '../../engine/fsrs'
import { adaptiveReviewKinds, ratingFromAnswer } from '../../engine/learningLoop'
import { memoryRadar } from '../../engine/memoryRadar'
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
  const nature = p.settings.learningMode === 'nature' && params.get('source') === 'nature'
  const [newCount, setNewCount] = useState(0)
  const limit = Math.min(MAX_PER_SESSION, Math.max(1, Number(params.get('n')) || MAX_PER_SESSION))
  const mode = nature || params.get('mode') === 'quiz' ? 'quiz' : 'cards'
  const source = params.get('source') === 'radar' ? 'radar' : 'due'
  const [items, setItems] = useState<Array<{ s: WordState; w: Word }> | null>(null)
  const [pool, setPool] = useState<Word[]>([])
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [question, setQuestion] = useState<Question | null>(null)
  const [stats, setStats] = useState({ n: 0, again: 0, correct: 0 })
  const shownAt = useRef(performance.now())
  const answer = useRef<AnswerResult | null>(null)
  const { run, blocked, notice } = useSessionSave()

  useEffect(() => {
    void (async () => {
      const words = await allWordsFor(p.id)
      const byId = new Map(words.map((w) => [w.id, w]))
      let states: WordState[]
      if (nature) {
        const all = await getStates(p.id)
        const seen = new Set(all.filter(s => s.card || s.status === 'suspended').map(s => s.wordId))
        const schedule = naturePlan(all, byId, dateKey(), words.filter(w => !seen.has(w.id)).length)
        states = schedule.pending
        setNewCount(schedule.remaining)
      } else if (source === 'radar') {
        const all = await getStates(p.id)
        const now = Date.now()
        const pts = memoryRadar(all, now).filter((x) => x.zone !== 'safe')
        const sm = new Map(all.map((s) => [s.wordId, s]))
        states = pts.slice(0, 12).map((x) => sm.get(x.wordId)).filter((s): s is WordState => !!s)
      } else {
        states = (await dueStates(p.id)).sort((a, b) => a.due - b.due).slice(0, limit)
        // light shuffle within chunks of 5 so order is not predictable but overdue still comes first
        states = states.reduce<WordState[][]>((acc, s, k) => { (acc[Math.floor(k / 5)] ??= []).push(s); return acc }, []).flatMap((c) => shuffle(c))
      }
      setPool(words)
      setItems(states.map((s) => ({ s, w: byId.get(s.wordId) })).filter((x): x is { s: WordState; w: Word } => !!x.w))
    })()
  }, [p.id, source, nature, limit])

  const cur = items?.[i]
  useEffect(() => {
    shownAt.current = performance.now()
    setFlipped(false)
    if (cur && (mode === 'quiz' || source === 'radar')) setQuestion(firstAvailable(cur.w, nature ? ['reverse-choice', 'meaning-choice', 'recall-typed'] : adaptiveReviewKinds(cur.s.dna), { pool, lang }))
    else setQuestion(null)
  }, [cur?.s.wordId, i, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const rate = useCallback((rating: ReviewRating, response?: AnswerResult) => {
    if (!cur) return
    const elapsed = performance.now() - shownAt.current
    const apply = () => reviewWord(p.id, cur.s.wordId, rating, elapsed, nature)
    void run(async () => {
      if (question && response) await recordAnswer(p.id, question, response, 'review', apply)
      else await apply()
      setStats(s => ({ ...s, n: s.n + 1, again: s.again + (rating === 1 ? 1 : 0) }))
      answer.current = null
      setI(x => x + 1)
    })
  }, [cur, p.id, question, run, nature])

  // Keyboard: space flips, 1–4 rate
  useEffect(() => {
    if (nature || question || !cur) return
    const h = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
      if (flipped && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as ReviewRating)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [question, cur, flipped, rate, nature])

  if (!items) return <div className="session" />
  if (items.length === 0) {
    return <SessionFrame progress={0} confirmExit={false}><EmptyState title={t('learn.reviewNone')} /></SessionFrame>
  }
  if (!cur) {
    const lines = [t('session.summaryReviewed', { n: stats.n })]
    if (stats.n) lines.push(t('session.summaryAccuracy', { n: Math.round(((stats.n - stats.again) / stats.n) * 100) }))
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
        <QuestionView key={question.uid} q={question} blocked={blocked}
          onAnswer={r => { answer.current = r }}
          onContinue={() => {
            const r = answer.current
            if (r) rate(ratingFromAnswer(r.correct, r.ms, r.typo), r)
          }} />
      </SessionFrame>
    )
  }

  if (nature) return <div className="session" />
  const preview = cur.s.card ? previewIntervals(cur.s.card) : null
  const ratings: Array<{ r: ReviewRating; key: 'again' | 'hard' | 'good' | 'easy' }> = [
    { r: 1, key: 'again' }, { r: 2, key: 'hard' }, { r: 3, key: 'good' }, { r: 4, key: 'easy' },
  ]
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
