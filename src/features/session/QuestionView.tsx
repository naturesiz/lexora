import { useEffect, useMemo, useRef, useState } from 'react'
import { useActiveTimer } from './useActiveTimer'
import type { Playback } from '../../lib/speech'
import { Check, X, Lightbulb } from 'lucide-react'
import type { AnswerResult, Question } from '../../engine/questions/types'
import { checkTyped, normalizeAnswer } from '../../engine/text'
import { shuffle } from '../../engine/random'
import { SpeakButton, TrReveal } from '../../components/ui'
import { useActiveProfile, useT } from '../../state/hooks'

/**
 * Renders any Question (choice / typed / match / order) and reports the answer once.
 * `feedback=false` (placement) skips explanations and continues immediately.
 */
export function QuestionView({ q, onAnswer, onContinue, onUnavailable, onHeard, blocked = false, feedback = true, allowSkip = true }: {
  q: Question
  onUnavailable?: () => void
  onHeard?: () => void
  onAnswer: (r: AnswerResult) => void
  onContinue: () => void
  blocked?: boolean
  feedback?: boolean
  allowSkip?: boolean
}) {
  const t = useT()
  const p = useActiveProfile()
  const [audio, setAudio] = useState<Playback>('waiting')
  const [heard, setHeard] = useState(false)
  const ready = !q.audioOnly || heard
  const failed = audio === 'failed' || audio === 'interrupted'
  const timer = useActiveTimer(q.uid)
  const hinted = useRef(!!q.support)
  const [result, setResult] = useState<AnswerResult | null>(null)
  useEffect(() => { hinted.current = !!q.support; setResult(null) }, [q.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (chosen: string, correct: boolean, typo = false) => {
    if (result || !ready || blocked) return
    const { ms, interrupted } = timer.current.read(performance.now())
    const r: AnswerResult = { chosen, correct, typo, ms, hintUsed: hinted.current, unassisted: !interrupted && !hinted.current && !typo }
    setResult(r)
    onAnswer(r)
    if (!feedback) onContinue()
  }

  // Enter continues after feedback
  useEffect(() => {
    if (!result || !feedback || blocked) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); onContinue() } }
    const id = setTimeout(() => window.addEventListener('keydown', h), 150)
    return () => { clearTimeout(id); window.removeEventListener('keydown', h) }
  }, [result, feedback, blocked, onContinue])

  const autoPlay = !!q.audioOnly || (!!p?.settings.autoPlayAudio && q.kind === 'meaning-choice')
  const sentenceLike = q.prompt.length > 40 || q.prompt.includes('_____')

  return (
    <div className="stack-lg fade-in" key={q.uid}>
      <div className="stack">
        <div className="q-instruction">{q.instruction}</div>
        {q.audioOnly && q.audio && (
          <>
            <SpeakButton text={q.audio} big autoPlay={autoPlay} label={failed ? t('audio.retry') : t('common.listen')}
              onState={state => {
                setAudio(state)
                if (state === 'completed' && !heard) {
                  timer.current.reset(performance.now(), document.hidden)
                  setHeard(true)
                  onHeard?.()
                }
              }} />
            {!ready && <p role="status" className="muted">{failed ? t(audio === 'interrupted' ? 'audio.interrupted' : 'audio.failed') : t('audio.wait')}</p>}
            {!ready && failed && onUnavailable && (
              <button className="btn btn-secondary" disabled={blocked} onClick={onUnavailable}>{t('audio.skip')}</button>
            )}
          </>
        )}
        {q.context && (
          <div lang={q.kind === 'reading' ? 'en' : undefined} className={`q-context${q.kind === 'reading' ? ' q-context-passage' : ''}`}>
            {q.contextTitle && <div className="eyebrow" style={{ marginBottom: 8 }}>{q.contextTitle}</div>}
            {q.kind === 'reading' ? q.context.split('\n').map((x, i) => <p key={i}>{x}</p>) : q.context}
          </div>
        )}
        {q.prompt && (
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <h2 className={`q-prompt${sentenceLike ? ' q-prompt-sentence' : ''} grow`}>{q.prompt}</h2>
            {!q.audioOnly && q.audio && q.kind !== 'cloze' && q.kind !== 'cloze-context' && q.kind !== 'ordering' && <SpeakButton text={q.audio} autoPlay={autoPlay} />}
          </div>
        )}
      </div>

      {ready && q.format === 'choice' && <ChoiceInput q={q} result={result} onSubmit={submit} />}
      {q.format === 'typed' && <TypedInput onHint={() => { hinted.current = true }} q={q} result={result} onSubmit={submit} />}
      {q.format === 'match' && <MatchInput q={q} result={result} onSubmit={submit} />}
      {q.format === 'order' && <OrderInput q={q} result={result} onSubmit={submit} />}

      {ready && !result && allowSkip && (
        <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'center' }} onClick={() => submit('', false)}>{t('common.skip')}</button>
      )}

      {result && feedback && (
        <div className="stack">
          <Feedback q={q} r={result} />
          <button className="btn btn-primary btn-lg btn-block" disabled={blocked} onClick={onContinue} autoFocus>{t('common.continue')}</button>
        </div>
      )}
    </div>
  )
}

function Feedback({ q, r }: { q: Question; r: AnswerResult }) {
  const t = useT()
  const why = !r.correct && r.chosen ? q.whyWrong?.[r.chosen] : undefined
  return (
    <div className={`feedback ${r.correct ? 'feedback-ok' : 'feedback-bad'}`} role="status">
      <div className="feedback-title">
        {r.correct ? <Check size={18} /> : <X size={18} />}
        {r.correct ? (r.typo ? t('common.typo') : t('common.correct')) : r.chosen === '' ? t('common.skipped') : t('common.wrong')}
      </div>
      {!r.correct && q.format !== 'match' && <div><span className="muted">{t('common.answer')}:</span> <strong>{q.answer}</strong></div>}
      {r.typo && <div><span className="muted">{t('common.answer')}:</span> <strong>{q.answer}</strong></div>}
      {why && <div>{why}</div>}
      <div className="muted" style={{ whiteSpace: 'pre-line' }}>{q.explanation}</div>
      <TrReveal text={q.translation} />
    </div>
  )
}

function ChoiceInput({ q, result, onSubmit }: { q: Question; result: AnswerResult | null; onSubmit: (c: string, ok: boolean) => void }) {
  const options = q.options ?? []
  useEffect(() => {
    if (result) return
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const i = Number(e.key) - 1
      const o = options[i]
      if (o !== undefined) onSubmit(o, o === q.answer)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [q.uid, result]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="options" role="group">
      {options.map((o, i) => {
        let cls = 'option'
        if (result) {
          if (o === q.answer) cls += ' correct'
          else if (o === result.chosen) cls += ' wrong'
          else cls += ' dim'
        }
        return (
          <button key={o} className={cls} disabled={!!result} onClick={() => onSubmit(o, o === q.answer)}>
            <span className="key" aria-hidden>{i + 1}</span>
            <span className="grow">{o}</span>
          </button>
        )
      })}
    </div>
  )
}

function TypedInput({ q, result, onSubmit, onHint }: { onHint: () => void; q: Question; result: AnswerResult | null; onSubmit: (c: string, ok: boolean, typo?: boolean) => void }) {
  const t = useT()
  const [value, setValue] = useState('')
  const [meaning, setMeaning] = useState(false)
  const [hint, setHint] = useState(false)
  const [near, setNear] = useState('')
  useEffect(() => { setValue(''); setHint(false); setMeaning(false); setNear('') }, [q.uid])
  const check = () => {
    const typed = normalizeAnswer(value)
    // The learner knows a word with this meaning. Ask for the taught one without recording an error.
    if (q.near?.some(w => normalizeAnswer(w) === typed) && checkTyped(value, q.accept ?? [q.answer]) !== 'correct') {
      setNear(value.trim())
      setValue('')
      return
    }
    const v = checkTyped(value, q.accept ?? [q.answer])
    onSubmit(value, v === 'correct' || (v === 'typo' && !q.exactSpelling), v === 'typo' && !q.exactSpelling)
  }
  const state = result ? (result.correct ? ' correct' : ' wrong') : ''
  return (
    <div className="stack-sm">
      {q.support && <p className="typed-support num" lang="en">{q.support}</p>}
      <form className="typed" onSubmit={(e) => { e.preventDefault(); if (!result && value.trim()) check() }}>
        <input className={`input${state}`} value={value} onChange={(e) => setValue(e.target.value)} disabled={!!result}
          autoFocus autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} lang="en" aria-label={q.instruction} />
        {!result && <button type="submit" className="btn btn-primary" style={{ height: 56, flex: 'none' }} disabled={!value.trim()}>{t('common.check')}</button>}
      </form>
      <div role="status" className="muted">{!result && near && t('question.near', { word: near, n: q.answer.length })}</div>
      {!result && q.meaningHint && (
        meaning ? <p role="status" className="muted">{q.meaningHint}</p>
          : <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
            onHint()
            setMeaning(true)
          }}><Lightbulb /> {t('nature.showMeaning')}</button>
      )}
      {!result && q.hint && (!q.meaningHint || meaning) && (
        hint ? <div className="subtle num" style={{ letterSpacing: '0.12em' }}>{q.hint}</div>
          : <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { onHint(); setHint(true) }}><Lightbulb /> {t(q.meaningHint ? 'nature.showLetter' : 'common.hint')}</button>
      )}
    </div>
  )
}

function MatchInput({ q, result, onSubmit }: { q: Question; result: AnswerResult | null; onSubmit: (c: string, ok: boolean) => void }) {
  const pairs = q.pairs ?? []
  const left = useMemo(() => shuffle(pairs.map((p) => p[0])), [q.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const right = useMemo(() => shuffle(pairs.map((p) => p[1])), [q.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<string | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState(0)
  const [flash, setFlash] = useState<string | null>(null)
  const pick = (r: string) => {
    if (!sel || result) return
    const ok = pairs.some(([a, b]) => a === sel && b === r)
    if (ok) {
      const next = new Set(done).add(sel)
      setDone(next)
      setSel(null)
      if (next.size === pairs.length) onSubmit(errors ? `${errors} mistakes` : 'all', errors === 0)
    } else {
      setErrors((e) => e + 1)
      setFlash(r)
      setTimeout(() => setFlash(null), 400)
    }
  }
  const matchedRight = new Set(pairs.filter(([a]) => done.has(a)).map(([, b]) => b))
  return (
    <div className="match-grid">
      <div className="match-col">
        {left.map((l) => (
          <button key={l} className={`option${sel === l ? ' selected' : ''}${done.has(l) ? ' matched' : ''}`} disabled={done.has(l) || !!result} onClick={() => setSel(l)}>{l}</button>
        ))}
      </div>
      <div className="match-col">
        {right.map((r) => (
          <button key={r} className={`option${matchedRight.has(r) ? ' matched' : ''}${flash === r ? ' wrong' : ''}`} disabled={matchedRight.has(r) || !!result} onClick={() => pick(r)}>{r}</button>
        ))}
      </div>
    </div>
  )
}

function OrderInput({ q, result, onSubmit }: { q: Question; result: AnswerResult | null; onSubmit: (c: string, ok: boolean) => void }) {
  const t = useT()
  const tokens = q.tokens ?? []
  const [picked, setPicked] = useState<number[]>([])
  useEffect(() => setPicked([]), [q.uid])
  const sentence = picked.map((i) => tokens[i]).join(' ')
  return (
    <div className="stack">
      <div className="tokens tokens-answer" aria-live="polite">
        {picked.map((i, k) => (
          <button key={`${i}-${k}`} className="token" disabled={!!result} onClick={() => setPicked((p) => p.filter((x) => x !== i))}>{tokens[i]}</button>
        ))}
      </div>
      <div className="tokens">
        {tokens.map((tok, i) => (picked.includes(i) ? null : (
          <button key={i} className="token" disabled={!!result} onClick={() => setPicked((p) => [...p, i])}>{tok}</button>
        )))}
      </div>
      {!result && (
        <button className="btn btn-primary btn-block" disabled={picked.length !== tokens.length}
          onClick={() => onSubmit(sentence, sentence.toLowerCase() === q.answer.toLowerCase())}>{t('common.check')}</button>
      )}
    </div>
  )
}
