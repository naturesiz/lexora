import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { content } from '../../content'
import { db } from '../../db/db'
import { allWordsFor, getStates, recordAnswer } from '../../db/repo'
import type { AnswerResult, Question } from '../../engine/questions/types'
import { examResult, expired } from '../../engine/sessionResults'
import { DAY_MS } from '../../lib/date'
import { EmptyState } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { buildQuiz, type BuiltQuiz } from './presets'
import { GrammarLesson } from './GrammarLesson'

/** Generic practice/exam runner for any list of questions built from URL presets. */
export function QuizSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [params] = useSearchParams()
  const [quiz, setQuiz] = useState<BuiltQuiz | null>(null)
  const [i, setI] = useState(0)
  const [lessonSeen, setLessonSeen] = useState(false)
  const [excluded, setExcluded] = useState(0)
  const [heardId, setHeardId] = useState<string>()
  const [log, setLog] = useState<Array<{ q: Question; r: AnswerResult }>>([])
  const [deadline, setDeadline] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const ctx = params.get('preset') === 'exam' ? 'exam' : 'practice'
  const save = useSessionSave()

  useEffect(() => {
    void (async () => {
      const [words, states, attempts] = await Promise.all([
        allWordsFor(p.id), getStates(p.id),
        db.attempts.where('[profileId+at]').between([p.id, Date.now() - 90 * DAY_MS], [p.id, Infinity]).toArray(),
      ])
      const built = buildQuiz(params, { profile: p, words, states, attempts, lang })
      setQuiz(built)
      if (built.timeLimitMs) setDeadline(Date.now() + built.timeLimitMs)
    })()
  }, [p.id, params.toString()]) // eslint-disable-line react-hooks/exhaustive-deps

  const timeUp = expired(deadline, now)
  const complete = !!quiz && log.length + excluded === quiz.questions.length
  useEffect(() => {
    if (!deadline || timeUp || complete) return
    const id = setTimeout(() => setNow(Date.now()), Math.min(1000, Math.max(0, deadline - Date.now())))
    return () => clearTimeout(id)
  }, [deadline, now, timeUp, complete])

  if (!quiz) return <div className="session" />
  if (!quiz.questions.length) return <SessionFrame progress={0} confirmExit={false}><EmptyState title={t('exam.empty')} /></SessionFrame>

  const topic = quiz.lessonTopic ? content.grammarTopics.find((g) => g.id === quiz.lessonTopic) : undefined
  if (topic && !lessonSeen) {
    return (
      <SessionFrame progress={0} confirmExit={false}>
        <GrammarLesson topic={topic} />
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setLessonSeen(true)} autoFocus>{t('mistakes.practise')}</button>
      </SessionFrame>
    )
  }

  const q = quiz.questions[i]
  if (!q || (timeUp && !complete && !save.blocked)) {
    const submitted = ctx === 'exam' ? log.filter(x => x.r.chosen !== '') : log
    const unheard = excluded + Number(!!q?.audioOnly && q.uid !== heardId && !log.some(x => x.q.uid === q.uid))
    const result = examResult(quiz.questions.length - unheard, submitted.map(x => x.r.correct))
    const lines = result.score === null ? [t('audio.untested')] : [`${result.correct} / ${result.total}`, t('session.summaryAccuracy', { n: result.score })]
    if (unheard) lines.push(t('audio.excluded', { n: unheard }))
    if (ctx === 'exam') {
      lines.push(t('exam.completion', { n: result.answered, total: result.total }),
        t('exam.breakdown', { wrong: result.wrong, blank: result.blank }))
    }
    const wrong = submitted.filter((x) => !x.r.correct)
    return (
      <SessionSummary title={t('session.summary')} lines={lines} to={ctx === 'exam' ? '/practice/exam' : '/'}>
        {wrong.length > 0 && (
          <div className="card list">
            {wrong.map(({ q: wq, r }) => (
              <div key={wq.uid} className="list-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}>
                <strong>{wq.prompt || wq.audio}</strong>
                {r.chosen && <span style={{ color: 'var(--c-danger)', fontSize: 'var(--text-sm)' }}>{t('common.yourAnswer')}: {r.chosen}</span>}
                <span style={{ color: 'var(--c-success)', fontSize: 'var(--text-sm)' }}>{t('common.answer')}: {wq.answer}</span>
                <span className="muted" style={{ fontSize: 'var(--text-sm)', whiteSpace: 'pre-line' }}>{(r.chosen && wq.whyWrong?.[r.chosen]) || wq.explanation}</span>
              </div>
            ))}
          </div>
        )}
      </SessionSummary>
    )
  }

  const left = deadline ? Math.max(0, deadline - now) : null
  const count = left != null ? `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}` : `${i}/${quiz.questions.length}`
  return (
    <SessionFrame progress={i / quiz.questions.length} count={count}>
      {q.level && <div className="row-between"><span className="stage-tag"><span className="dot" style={{ background: `var(--c-${q.skill})` }} />{t(`skill.${q.skill}`)}</span><span className="badge badge-level">{q.level}</span></div>}
      {save.notice}
      <QuestionView key={q.uid} q={q} blocked={save.blocked}
        onHeard={() => setHeardId(q.uid)}
        onUnavailable={() => {
          setExcluded(n => n + 1)
          setI(n => n + 1)
        }}
        onAnswer={r => {
          const submitted = Date.now()
          if (expired(deadline, submitted)) { setNow(submitted); return }
          void save.run(async () => {
            await recordAnswer(p.id, q, r, ctx)
            setLog(l => [...l, { q, r }])
          })
        }}
        onContinue={() => setI((x) => x + 1)} />
    </SessionFrame>
  )
}
