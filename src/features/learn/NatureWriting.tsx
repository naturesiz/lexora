import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SettingsButton, SpeakButton, TrReveal } from '../../components/ui'
import type { Word } from '../../content/schema'
import { content } from '../../content/study'
import { checkDraft, storyFor, writingTargets } from '../../engine/natureWriting'
import { shuffleOptions } from '../../engine/random'
import { dateKey } from '../../lib/date'
import { useLang, useProfile, useT, useWords, useWordStates } from '../../state/hooks'

export default function NatureWriting() {
  const p = useProfile()
  const t = useT()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  if (!words || !states) return null
  const targets = writingTargets(words.words, states, dateKey())
  return (
    <div className="session">
      <main className="page page-narrow" style={{ width: '100%' }}>
        <div className="row-between"><h1 className="page-title">{t('writing.title')}</h1><SettingsButton /></div>
        {p.settings.learningMode === 'nature' && targets.length
          ? <Workshop key={JSON.stringify([p.id, ...targets.map(w => w.id)])} words={targets} />
          : <p>{t('writing.empty')}</p>}
        <Link className="btn btn-secondary btn-block" to="/" replace>{t('session.backHome')}</Link>
      </main>
    </div>
  )
}

function Workshop({ words }: { words: Word[] }) {
  const t = useT()
  const lang = useLang()
  const story = storyFor(words, content.stories)
  const question = story?.questions[0]
  const [options] = useState(() => shuffleOptions(question?.options ?? []))
  const [choice, setChoice] = useState('')
  const [writing, setWriting] = useState(false)
  const [draft, setDraft] = useState('')
  const [checked, setChecked] = useState(false)
  const { missing, hasContext } = checkDraft(words, draft)
  const compare = checked && !missing.length && hasContext
  const correct = choice === question?.options[0]
  return (
    <section className="card card-pad-lg stack">
      <div className="row wrap">{words.map(w => <strong key={w.id} lang="en">{w.word}</strong>)}</div>
      {writing && <>
        {story?.writingPrompt && <strong>{story.writingPrompt[lang]}</strong>}
        <label htmlFor="draft">{t('writing.prompt')}</label>
        <textarea id="draft" lang="en" className="textarea" value={draft} maxLength={1200}
          onChange={e => { setDraft(e.target.value); setChecked(false) }} />
        <p className="muted">{t('writing.limit')}</p>
        <button className="btn btn-primary" onClick={() => setChecked(true)}>{t('common.check')}</button>
        <div role="status">{checked && (missing.length
          ? t('writing.missing', { words: missing.map(w => w.word).join(', ') })
          : hasContext ? t('writing.compare') : t('writing.context'))}</div>
      </>}
      {(!writing || compare) && <>
        {story && <>
          <h2 className="section-title" lang="en">{story.title}</h2>
          {story.paragraphs.map((para, i) => <div key={i} className="stack-sm">
            <p lang="en">{para}</p>
            <div className="row wrap"><SpeakButton text={para} /><TrReveal text={story.paragraphsTr?.[i]} /></div>
          </div>)}
        </>}
        {words.filter(w => !story?.words.includes(w.id)).map(w => {
          const example = w.examples[0]?.replace(/[{}]/g, '') || w.word
          return <div key={w.id} className="stack-sm">
            <p lang="en">{example}</p>
            <div className="row wrap"><SpeakButton text={example} /><TrReveal text={w.examplesTr?.[0] ?? w.tr} /></div>
          </div>
        })}
      </>}
      {!writing && <>
        {question && <>
          <h2 lang="en" className="section-title">{question.q}</h2>
          {options.map(opt => <button key={opt} lang="en" className="btn btn-secondary" disabled={correct}
            aria-pressed={choice === opt} onClick={() => setChoice(opt)}>{opt}</button>)}
          <div role="status">{choice && t(correct ? 'common.correct' : 'writing.retry')}</div>
        </>}
        <button className="btn btn-primary" disabled={!!question && !correct}
          onClick={() => setWriting(true)}>{t('writing.start')}</button>
      </>}
    </section>
  )
}
