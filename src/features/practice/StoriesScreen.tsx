import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { content } from '../../content/study'
import type { Story } from '../../content/schema'
import { recordAnswer } from '../../db/repo'
import { readingQuestion } from '../../engine/questions/generate'
import { LevelBadge, PageHeader, SpeakButton, TrReveal } from '../../components/ui'
import { useLang, useProfile, useT, useWordStates, useWords } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'

/** Story Mode: graded stories that reuse the learner’s words, followed by comprehension questions. */
export default function StoriesScreen() {
  const { id } = useParams()
  const story = content.stories.find((s) => s.id === id)
  return story ? <StoryReader story={story} /> : <StoryList />
}

function StoryList() {
  const t = useT()
  const p = useProfile()
  const states = useWordStates(p.id)
  if (!states) return null
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.stories')} subtitle={t('practice.storiesSub')} />
      <div className="grid grid-2">
        {content.stories.map((s) => {
          const known = s.words.filter((w) => states.get(w)?.introducedAt).length
          return (
            <Link key={s.id} to={`/practice/stories/${s.id}`} className="card card-interactive stack-sm">
              <div className="row-between"><LevelBadge level={s.level} /><ChevronRight size={16} className="subtle" /></div>
              <h2 className="display" style={{ fontSize: 'var(--text-2xl)' }}>{s.title}</h2>
              <p className="muted" style={{ fontSize: 'var(--text-sm)' }}>{s.paragraphs[0]?.slice(0, 110)}…</p>
              <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('stories.known', { n: known, m: s.words.length })}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

function StoryReader({ story }: { story: Story }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const words = useWords(p.id)
  const save = useSessionSave()
  const [qi, setQi] = useState<number | null>(null)
  const q = useMemo(() => {
    const passage = { id: story.id, level: story.level, title: story.title, text: story.paragraphs.join('\n'), questions: story.questions }
    return qi != null ? readingQuestion(passage, qi, lang) : null
  }, [story, qi, lang])
  const wordSet = new Map(story.words.map((id) => [words?.byId.get(id)?.word.toLowerCase() ?? id, id]))
  const renderPara = (text: string) => text.split(/(\b[\w']+\b)/g).map((tok, i) => {
    const id = [...wordSet.entries()].find(([w]) => tok.toLowerCase().startsWith(w) && tok.length - w.length <= 3)?.[1]
    return id ? <Link key={i} to={`/words/${id}`} className="hl">{tok}</Link> : <span key={i}>{tok}</span>
  })
  return (
    <div className="page page-narrow rise-in">
      <Link to="/practice/stories" className="link">← {t('practice.stories')}</Link>
      <div className="row-between"><h1 className="page-title">{story.title}</h1><LevelBadge level={story.level} /></div>
      <article className="stack" style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', lineHeight: 1.6 }}>
        {story.paragraphs.map((para, i) => (
          <div key={i} className="row" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <p>{renderPara(para)}</p>
              <TrReveal text={story.paragraphsTr?.[i]} />
            </div>
            <SpeakButton text={para} />
          </div>
        ))}
      </article>
      <hr className="divider" />
      {save.notice}
      {qi == null ? (
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setQi(0)}>{t('stories.questions')}</button>
      ) : q ? (
        <QuestionView key={q.uid} blocked={save.blocked} q={{ ...q, context: undefined }}
          onAnswer={(r) => void save.run(() => recordAnswer(p.id, q, r, 'practice'))}
          onContinue={() => setQi((x) => (x ?? 0) + 1)} />
      ) : (
        <Link to="/practice/stories" className="btn btn-secondary btn-block">{t('common.done')}</Link>
      )}
    </div>
  )
}
