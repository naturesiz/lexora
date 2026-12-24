import { Link } from 'react-router-dom'
import { ChevronRight, Repeat2 } from 'lucide-react'
import { Tile } from '../../components/art'
import { isRelearnDue } from '../../engine/relearn'
import { dateKey } from '../../lib/date'
import { useProfile, useT, useWordStates } from '../../state/hooks'

/** Shown on Today only when words wait in the Lasting tab. */
export function LastingReminder() {
  const t = useT()
  const states = useWordStates(useProfile().id)
  const n = states ? [...states.values()].filter(s => isRelearnDue(s, dateKey())).length : 0
  if (!n) return null
  return (
    <Link to="/lasting" className="list-row list-row-link">
      <Tile color="--c-success"><Repeat2 /></Tile><span className="grow">{t('lasting.reminder', { n })}</span><ChevronRight size={16} className="subtle" />
    </Link>
  )
}
