import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Word } from '../../content/schema'
import type { Relearn } from '../../db/types'
import { allWordsFor, answerRelearn, getStates, startRelearn } from '../../db/repo'
import { isRelearnDue, MAX_BATCH } from '../../engine/relearn'
import { canRelearn, relearnQuestion } from '../../engine/relearnWords'
import { requeueFailed, type LoopStep } from '../../engine/learningLoop'
import { shuffle } from '../../engine/random'
import { dateKey } from '../../lib/date'
import { EmptyState } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { MemoryScene } from '../learn/MemoryScene'
import { WordDetails, WordHeading } from '../learn/WordFace'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame, SessionSummary } from '../session/SessionFrame'
import { useSessionSave } from '../session/useSessionSave'

const MEET = 0
const WRITE = 1
interface Item { word: Word; relearn: Relearn }

/** With ?words= the first day of the chosen words, otherwise every word that waits today. */
export default function LastingSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [params] = useSearchParams()
  const [data, setData] = useState<{ pool: Word[]; items: Map<string, Item>; total: number } | null>(null)
  const [queue, setQueue] = useState<LoopStep[]>([])
  const [cues, setCues] = useState<Record<string, string>>({})
  const [missed, setMissed] = useState<ReadonlySet<string>>(new Set())
  const recalled = useRef(false)
  const save = useSessionSave()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [pool, rows] = await Promise.all([allWordsFor(p.id), getStates(p.id)])
      const today = dateKey()
      const states = new Map(rows.map(s => [s.wordId, s]))
      const chosen = params.get('words')?.split(',').slice(0, MAX_BATCH)
      const list = pool.flatMap(word => {
        const s = states.get(word.id)
        // A reload keeps the address, so words already started here must stay in the session.
        const wanted = chosen ? chosen.includes(word.id) && (canRelearn(word, s) || (!!s && isRelearnDue(s, today))) : !!s && isRelearnDue(s, today)
        return wanted ? [{ word, relearn: s?.relearn ?? { sessions: [] } }] : []
      })
      const items = shuffle(list)
      const steps: LoopStep[] = [
        ...items.filter(x => !x.relearn.sessions.length).map(x => ({ wordId: x.word.id, stage: MEET })),
        ...items.map(x => ({ wordId: x.word.id, stage: WRITE })),
      ]
      if (cancelled) return
      setData({ pool, items: new Map(items.map(x => [x.word.id, x])), total: steps.length })
      setCues(Object.fromEntries(items.map(x => [x.word.id, x.relearn.cue ?? ''])))
      setMissed(new Set(items.filter(x => x.relearn.missed === today).map(x => x.word.id)))
      setQueue(steps)
    })()
    return () => { cancelled = true }
  }, [p.id, params])

  const step = queue[0]
  const item = step && data?.items.get(step.wordId)
  const question = useMemo(() => {
    if (!data || !item || step?.stage !== WRITE) return null
    const q = relearnQuestion(item.word, item.relearn.sessions.length, { pool: data.pool, lang })
    const cue = cues[item.word.id]?.trim()
    return cue ? { ...q, explanation: `${q.explanation}\n${t('lasting.yourCue')}: ${cue}` } : q
  }, [step, item, data, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <div className="session" />
  if (!data.items.size) {
    return <SessionFrame progress={0} confirmExit={false} exitTo="/lasting"><EmptyState title={t('lasting.none')} /></SessionFrame>
  }
  if (!step || !item) {
    const n = data.items.size
    return <SessionSummary title={t('session.summary')} to="/lasting"
      lines={[t('lasting.done', { n }), t('lasting.firstTry', { n: n - missed.size, m: n })]} />
  }

  const { word } = item
  const done = data.total - queue.length
  return (
    <SessionFrame progress={done / data.total} count={`${done}/${data.total}`} exitTo="/lasting">
      {save.notice}
      <span className="stage-tag">{t(step.stage === MEET ? 'lasting.meet' : 'lasting.write')}</span>
      {question ? (
        <QuestionView key={question.uid} q={question} blocked={save.blocked}
          onAnswer={r => void save.run(async () => {
            await answerRelearn(p.id, question, r)
            recalled.current = r.correct && !r.hintUsed
            if (!recalled.current) setMissed(x => new Set(x).add(word.id))
          })}
          onContinue={() => setQueue(recalled.current ? queue.slice(1) : requeueFailed(queue.slice(1), step))} />
      ) : (
        <div className="stack-lg" key={word.id}>
          <WordHeading w={word} autoPlay={p.settings.autoPlayAudio} focus />
          <WordDetails w={word} compact />
          <MemoryScene word={word} />
          <div className="stack-sm">
            <label htmlFor="cue"><strong>{t('lasting.cue')}</strong> <span className="muted">({t('common.optional')})</span></label>
            <p className="muted" id="cue-help">{t('lasting.cueHelp')}</p>
            <textarea id="cue" className="textarea" aria-describedby="cue-help" maxLength={160} value={cues[word.id] ?? ''}
              onChange={e => setCues(x => ({ ...x, [word.id]: e.target.value }))} />
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={save.blocked} onClick={() => void save.run(async () => {
            await startRelearn(p.id, word.id, cues[word.id] ?? '')
            setQueue(x => x.slice(1))
          })}>{t('lasting.ready')}</button>
        </div>
      )}
    </SessionFrame>
  )
}
