import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { DayDots, Tile } from '../../components/art'
import type { WordState } from '../../db/types'
import { activeWeek, WEEK_DAYS } from '../../engine/week'
import { dateKey } from '../../lib/date'
import { useT } from '../../state/hooks'

/** The way into the seven-day set from Today and Learn. */
export function WeekCard({ states }: { states: WordState[] }) {
  const t = useT()
  const week = activeWeek(states, dateKey())
  return (
    <Link to="/week" className="card card-interactive stack-sm">
      <div className="row">
        <Tile color="--c-success"><CalendarDays /></Tile>
        <div className="grow">
          <strong>{t('week.title')}</strong>
          <div className="muted">{!week ? t('week.offer') : week.today ? t('week.doneToday') : t('week.dayOf', { n: week.done + 1 })}</div>
        </div>
        <ChevronRight size={16} className="subtle" />
      </div>
      {week && <DayDots done={week.done} total={WEEK_DAYS} label={t('week.title')} />}
    </Link>
  )
}
