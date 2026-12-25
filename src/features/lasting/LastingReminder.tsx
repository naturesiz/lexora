import { Link } from 'react-router-dom'
import { ChevronRight, Repeat2 } from 'lucide-react'
import { Tile } from '../../components/art'
import { isRelearnDue } from '../../engine/relearn'
import { dateKey } from '../../lib/date'
import type { WordState } from '../../db/types'
import { useT } from '../../state/hooks'

/** Shown on Today only when words wait in the Lasting tab. */
export function LastingReminder({ states }: { states: WordState[] }) {
  const t = useT()
  const today = dateKey()
  const n = states.filter(s => isRelearnDue(s, today)).length
  if (!n) return null
  return (
    <Link to="/lasting" className="list-row list-row-link">
      <Tile color="--c-success"><Repeat2 /></Tile><span className="grow">{t('lasting.reminder', { n })}</span><ChevronRight size={16} className="subtle" />
    </Link>
  )
}
