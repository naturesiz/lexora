import { useState } from 'react'
import { Link } from 'react-router-dom'
import { content } from '../../content/study'
import type { Word } from '../../content/schema'
import type { Token } from '../../engine/storyRecall'
import { stripBraces } from '../../engine/text'
import { SpeakButton, TrReveal } from '../../components/ui'
import { useT } from '../../state/hooks'

/** Tapping a word shows its meaning under the paragraph, so the reader keeps their place. */
export function Paragraph({ text, tokens, tr }: { text: string; tokens: Token[]; tr?: string }) {
  const [open, setOpen] = useState<Word>()
  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <div className="grow">
        <p>{tokens.map((x, i) => {
          const word = x.wordId ? content.wordById.get(x.wordId) : undefined
          return word ? <button key={i} type="button" className="hl story-word" aria-expanded={open === word}
            onClick={() => setOpen(o => o === word ? undefined : word)}>{x.text}</button> : <span key={i}>{x.text}</span>
        })}</p>
        <div role="status">{open && <WordGloss word={open} />}</div>
        <TrReveal text={tr} />
      </div>
      <SpeakButton text={stripBraces(text)} />
    </div>
  )
}

function WordGloss({ word }: { word: Word }) {
  const t = useT()
  return (
    <div className="story-gloss row">
      <span className="grow"><strong>{word.word}</strong> · {word.tr}</span>
      <SpeakButton text={word.word} />
      <Link className="link" to={`/words/${word.id}`}>{t('stories.wordPage')}</Link>
    </div>
  )
}
