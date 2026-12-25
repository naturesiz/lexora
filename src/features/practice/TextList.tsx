import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CEFR_LEVELS } from '../../content/constants'
import type { Cefr } from '../../content/schema'
import { groupTexts, knownMarks, type Mark } from '../../engine/storyRecall'
import { Cover, type ArtName } from '../../components/art'
import { LevelBadge, PageHeader } from '../../components/ui'
import { useProfile, useT, useWordStates } from '../../state/hooks'
import { useTextHistory } from './textHistory'

interface Item { id: string; level: Cefr; title: string; words?: string[] }

/** The story and the dialogue list share one order: due recalls, texts with your words, then every level. */
export function TextList<T extends Item>({ items, marksOf, preview, path, title, subtitle, art }: {
  art: ArtName;
  items: T[]; marksOf: (x: T) => Mark[]; preview: (x: T) => string; path: string; title: string; subtitle: string
}) {
  const t = useT()
  const p = useProfile()
  const states = useWordStates(p.id)
  const history = useTextHistory(p.id)
  if (!states || !history) return null
  const { due, forYou, rest } = groupTexts(items, marksOf, states, history, Date.now())
  const card = (x: T) => {
    // The opening lines would give away words that are about to be asked.
    const text = due.includes(x) ? undefined : preview(x)
    const marks = marksOf(x)
    const known = knownMarks(marks, states).length
    return <TextCard key={x.id} id={x.id} to={`${path}/${x.id}`} level={x.level} title={x.title} text={text}
      note={[history.has(x.id) && t('stories.read'), marks.length > 0 && t('stories.known', { n: known, m: marks.length })].filter(Boolean).join(' · ')} />
  }
  const group = (key: string, name: ReactNode, list: T[], hint?: string) => list.length > 0 && (
    <section key={key} className="stack">
      <div><h2 className="section-title">{name}</h2>{hint && <p className="muted">{hint}</p>}</div>
      <div className="poster-grid">{list.map(card)}</div>
    </section>
  )
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={title} subtitle={subtitle} art={art} />
      {group('due', t('stories.due'), due, t('stories.dueHint'))}
      {group('you', t('stories.forYou'), forYou, t('stories.forYouHint'))}
      {CEFR_LEVELS.map(level => group(level, t('stories.level', { level }), rest.filter(x => x.level === level)))}
    </div>
  )
}

/** One card of the story and dialogue lists. */
function TextCard({ id, to, level, title, text, note }: { id: string; to: string; level: Cefr; title: string; text?: string; note?: string }) {
  return (
    <Link to={to} className="card card-interactive card-art poster">
      <Cover id={id} />
      <div className="card-body">
        <div className="row-between"><LevelBadge level={level} />{note && <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{note}</span>}</div>
        <h3 className="display" style={{ fontSize: 'var(--text-xl)' }}>{title}</h3>
        {text && <p className="muted" style={{ fontSize: 'var(--text-sm)' }}>{text}</p>}
      </div>
    </Link>
  )
}
