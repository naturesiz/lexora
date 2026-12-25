import { Link } from 'react-router-dom'
import { ChevronRight, Lightbulb } from 'lucide-react'
import { Tile } from '../../components/art'
import { content } from '../../content/study'
import type { WordState } from '../../db/types'
import { groupTexts, storyMarks } from '../../engine/storyRecall'
import { useProfile, useT } from '../../state/hooks'
import { useTextHistory } from '../practice/textHistory'

/** The story that has waited longest for its words to be written from memory. */
export function StoryReminder({ states }: { states: Map<string, WordState> }) {
  const t = useT()
  const p = useProfile()
  const history = useTextHistory(p.id)
  const story = history && groupTexts(content.stories, storyMarks, states, history, Date.now()).due[0]
  if (!story) return null
  return (
    <Link to={`/practice/stories/${story.id}`} className="list-row list-row-link">
      <Tile color="--c-listening"><Lightbulb /></Tile><span className="grow">{story.title}</span>
      <span className="badge">{t('stories.due')}</span><ChevronRight size={16} className="subtle" />
    </Link>
  )
}
