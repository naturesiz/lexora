import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { content } from '../../content/study'
import type { Story, Word } from '../../content/schema'
import { recordAnswer } from '../../db/repo'
import { readingQuestion } from '../../engine/questions/generate'
import { recallDue, storyMarks, storyTokens, type Token } from '../../engine/storyRecall'
import { stripBraces } from '../../engine/text'
import { Cover } from '../../components/art'
import { LevelBadge, SpeakButton, TrReveal } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'
import { TextList } from './TextList'
import { useKnownMarks, useTextHistory } from './textHistory'
import { RecallOffer, WordRecall } from './WordRecall'

/** Story Mode: graded stories that reuse the learner’s words, comprehension questions, then the words from memory. */
export default function StoriesScreen() {
  const { id } = useParams()
  const t = useT()
  const story = content.stories.find((s) => s.id === id)
  if (story) return <StoryReader key={story.id} story={story} />
  return <TextList art="stories" items={content.stories} marksOf={storyMarks} path="/practice/stories" title={t('practice.stories')}
    subtitle={t('practice.storiesSub')} preview={s => stripBraces(s.paragraphs[0] ?? '').slice(0, 110).replace(/[^\p{L}]*\s\S*$/u, '') + '…'} />
}

function StoryReader({ story }: { story: Story }) {
  const t = useT()
  const p = useProfile()
  const marks = useMemo(() => storyMarks(story), [story])
  const known = useKnownMarks(marks)
  const history = useTextHistory(p.id)
  const [mode, setMode] = useState<'open' | 'read' | 'recall'>('open')
  if (!known || !history) return null
  const offer = mode === 'open' && known.length > 0 && recallDue(history.get(story.id), Date.now())
  return (
    <div className="page page-narrow rise-in">
      <Link to="/practice/stories" className="link">← {t('practice.stories')}</Link>
      <div className="row-between"><h1 className="page-title">{story.title}</h1><LevelBadge level={story.level} /></div>
      {offer ? <RecallOffer count={known.length} onStart={() => setMode('recall')} onRead={() => setMode('read')} />
        : mode === 'recall' ? <WordRecall textId={story.id} marks={known} onDone={() => setMode('read')} />
          : <StoryText story={story} recall={known.length} hasMarks={marks.length > 0} onRecall={() => { setMode('recall'); window.scrollTo(0, 0) }} onStart={() => setMode('read')} />}
    </div>
  )
}

function StoryText({ story, recall, hasMarks, onRecall, onStart }: {
  story: Story; recall: number; hasMarks: boolean; onRecall: () => void; onStart: () => void
}) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const save = useSessionSave()
  const tokens = useMemo(() => storyTokens(story, content.wordById), [story])
  const [qi, setQi] = useState<number | null>(null)
  const q = useMemo(() => {
    const passage = { id: story.id, level: story.level, title: story.title, text: story.paragraphs.map(stripBraces).join('\n'), questions: story.questions }
    return qi != null ? readingQuestion(passage, qi, lang) : null
  }, [story, qi, lang])
  return (
    <>
      <Cover id={story.id} className="art-banner" />
      <article className="stack story-text">
        {story.paragraphs.map((para, i) => <Paragraph key={i} text={para} tokens={tokens[i] ?? []} tr={story.paragraphsTr?.[i]} />)}
      </article>
      <hr className="divider" />
      {save.notice}
      {qi == null ? (
        <button className="btn btn-primary btn-lg btn-block" onClick={() => { onStart(); setQi(0) }}>{t('stories.questions')}</button>
      ) : q ? (
        <QuestionView key={q.uid} blocked={save.blocked} q={{ ...q, context: undefined }}
          onAnswer={(r) => void save.run(() => recordAnswer(p.id, q, r, 'practice'))}
          onContinue={() => setQi((x) => (x ?? 0) + 1)} />
      ) : (
        <div className="stack">
          {recall > 0 && <button className="btn btn-primary btn-lg btn-block" onClick={onRecall}>{t('recall.start', { n: recall })}</button>}
          {hasMarks && recall === 0 && <p className="muted">{t('recall.none')}</p>}
          <Link to="/practice/stories" className="btn btn-secondary btn-block">{t('common.done')}</Link>
        </div>
      )}
    </>
  )
}

/** Tapping a word shows its meaning under the paragraph, so the reader keeps their place. */
function Paragraph({ text, tokens, tr }: { text: string; tokens: Token[]; tr?: string }) {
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
