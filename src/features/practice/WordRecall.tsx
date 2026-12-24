import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Word } from '../../content/schema'
import { recordAnswer } from '../../db/repo'
import { markQuestion, type Mark } from '../../engine/storyRecall'
import { shuffle } from '../../engine/random'
import { useLang, useProfile, useT, useWords } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'

/** Asks the learner's own words in the sentences of a story or dialogue. The text itself stays hidden. */
export function WordRecall({ textId, marks, onDone }: { textId: string; marks: Mark[]; onDone: () => void }) {
  const words = useWords(useProfile().id)
  return words ? <RecallSteps textId={textId} marks={marks} words={words} onDone={onDone} /> : null
}

function RecallSteps({ textId, marks, words, onDone }: {
  textId: string; marks: Mark[]; words: { words: Word[]; byId: Map<string, Word> }; onDone: () => void
}) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const save = useSessionSave()
  // Fixed for the visit: an answer changes the word states and must not change the list. Story order would give clues.
  const [questions] = useState(() => shuffle(marks).flatMap(m => {
    const word = words.byId.get(m.wordId)
    const q = word && markQuestion(textId, m, word, { pool: words.words, lang })
    return q ? [q] : []
  }))
  const [i, setI] = useState(0)
  const [alone, setAlone] = useState<string[]>([])
  const q = questions[i]
  if (q) return (
    <div className="stack">
      <div className="eyebrow">{t('recall.title')} · {i + 1}/{questions.length}</div>
      {save.notice}
      <QuestionView key={q.uid} q={q} blocked={save.blocked} onContinue={() => setI(x => x + 1)}
        onAnswer={r => {
          if (r.correct && !r.hintUsed) setAlone(x => [...x, q.itemId])
          void save.run(() => recordAnswer(p.id, q, r, 'practice'))
        }} />
    </div>
  )
  const again = questions.filter(x => !alone.includes(x.itemId))
  return (
    <div className="card stack-sm" role="status">
      <strong>{t('recall.result', { n: alone.length, m: questions.length })}</strong>
      {again.length > 0 && (
        <p className="muted">{t('recall.again')} {again.map((x, k) => (
          <span key={x.uid}>{k > 0 && ', '}<Link className="hl" to={`/words/${x.wordId}`}>{words.byId.get(x.wordId!)?.word}</Link></span>
        ))}</p>
      )}
      <p className="muted">{t('recall.later')}</p>
      <button className="btn btn-secondary" onClick={onDone}>{t('recall.showText')}</button>
    </div>
  )
}

/** Shown before the text when its words are due. Reading first would turn the recall into copying. */
export function RecallOffer({ count, onStart, onRead }: { count: number; onStart: () => void; onRead: () => void }) {
  const t = useT()
  return (
    <section className="card card-pad-lg stack">
      <h2 className="section-title">{t('recall.offerTitle')}</h2>
      <p className="muted">{t('recall.offer', { n: count })}</p>
      <button className="btn btn-primary btn-lg btn-block" onClick={onStart}>{t('recall.start', { n: count })}</button>
      <button className="btn btn-ghost" onClick={onRead}>{t('recall.readFirst')}</button>
    </section>
  )
}
