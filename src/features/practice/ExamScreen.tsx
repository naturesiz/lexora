import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Clock, Flame, History, Hourglass, Target } from 'lucide-react'
import { CEFR_LEVELS } from '../../content/constants'
import type { Cefr } from '../../content/schema'
import { db } from '../../db/db'
import { Tile } from '../../components/art'
import { PageHeader, Segmented } from '../../components/ui'
import { useProfile, useT } from '../../state/hooks'
import { examAvailability } from './presets'

export default function ExamScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const [level, setLevel] = useState<Cefr>(p.level.grammar ?? 'B1')
  const data = useLiveQuery(async () => ({
    states: await db.wordStates.where('profileId').equals(p.id).toArray(),
    attempts: await db.attempts.where('profileId').equals(p.id).toArray(),
  }), [p.id])
  if (!data) return null
  const av = examAvailability(data)
  const exams = [
    { id: 'mostMissed', color: '--c-danger', icon: Flame, title: t('exam.mostMissed'), n: Math.min(20, av.mostMissed), ok: av.mostMissed >= 3 },
    { id: 'recent', color: '--c-info', icon: History, title: t('exam.recent'), n: Math.min(20, av.recent), ok: av.recent >= 3 },
    { id: 'forgetting', color: '--c-warning', icon: Hourglass, title: t('exam.forgetting'), n: Math.min(15, av.forgetting), ok: av.forgetting >= 1 },
    { id: 'mixed', color: '--c-success', icon: Clock, title: t('exam.mixed'), n: null, ok: true },
  ]
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.exam')} subtitle={t('practice.examSub')} art="exam" />
      <section className="card">
        <div className="list">
          {exams.map(({ id, color, icon: Icon, title, n, ok }) => (
            <button key={id} className="list-row list-row-link" disabled={!ok} style={{ border: 0, background: 'none', width: '100%', textAlign: 'left', opacity: ok ? 1 : 0.5 }}
              onClick={() => navigate(`/session/quiz?preset=exam&exam=${id}`)}>
              <Tile color={color}><Icon /></Tile>
              <div className="grow">
                <div style={{ fontWeight: 560 }}>{title}</div>
                <div className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{ok ? (n != null ? t('exam.questions', { n }) : '10:00') : t('exam.empty')}</div>
              </div>
              <ChevronRight size={16} className="subtle" />
            </button>
          ))}
          <div className="list-row" style={{ flexWrap: 'wrap' }}>
            <Tile color="--c-grammar"><Target /></Tile>
            <div className="grow" style={{ fontWeight: 560 }}>{t('exam.grammarLevel', { level })}</div>
            <Segmented value={level} onChange={setLevel} options={CEFR_LEVELS.map((l) => ({ value: l, label: l }))} />
            <button className="btn btn-primary btn-sm" onClick={() => navigate(`/session/quiz?preset=exam&exam=grammar&level=${level}`)}>{t('common.start')}</button>
          </div>
        </div>
      </section>
    </div>
  )
}
