import { Link } from 'react-router-dom'
import { ChevronRight, Lightbulb } from 'lucide-react'
import { Tile } from '../../components/art'
import { content } from '../../content/study'
import { groupTexts, storyMarks } from '../../engine/storyRecall'
import { useProfile, useT, useWordStates } from '../../state/hooks'
import { useTextHistory } from '../practice/textHistory'

/** The story that has waited longest for its words to be written from memory. */
export function StoryReminder() {
  const t = useT()
  const p = useProfile()
  const states = useWordStates(p.id)
  const history = useTextHistory(p.id)
  const story = states && history && groupTexts(content.stories, storyMarks, states, history, Date.now()).due[0]
  if (!story) return null
  return (
    <Link to={`/practice/stories/${story.id}`} className="list-row list-row-link">
      <Tile color="--c-listening"><Lightbulb /></Tile><span className="grow">{story.title}</span>
      <span className="badge">{t('stories.due')}</span><ChevronRight size={16} className="subtle" />
    </Link>
  )
}
