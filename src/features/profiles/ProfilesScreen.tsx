import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { db } from '../../db/db'
import { useApp } from '../../state/app'
import { useT } from '../../state/hooks'
import { Art } from '../../components/art'
import { Avatar, LevelBadge } from '../../components/ui'
import { BrandMark } from '../../app/Shell'

export function ProfilesScreen() {
  const t = useT()
  const navigate = useNavigate()
  const setActive = useApp((s) => s.setActiveProfile)
  const profiles = useLiveQuery(() => db.profiles.orderBy('updatedAt').reverse().toArray(), [])
  if (!profiles) return null
  return (
    <div className="session" style={{ justifyContent: 'center' }}>
      <div className="page page-narrow rise-in" style={{ width: '100%', gap: 'var(--space-8)' }}>
        <div className="stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Art name="welcome" className="art-banner" />
          <BrandMark size={44} />
          <h1 className="page-title" style={{ marginTop: 'var(--space-4)' }}>{t('profiles.title')}</h1>
          <p className="page-subtitle">{profiles.length ? t('profiles.subtitle') : t('profiles.empty')}</p>
        </div>
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          {profiles.map((p) => (
            <button key={p.id} className="card card-interactive stack-sm" style={{ alignItems: 'center', textAlign: 'center', padding: 'var(--space-6) var(--space-4)' }}
              onClick={() => { setActive(p.id); navigate('/') }}>
              <Avatar name={p.name} color={p.color} size={64} />
              <strong style={{ marginTop: 'var(--space-2)' }}>{p.name}</strong>
              <LevelBadge level={p.level.overall} />
            </button>
          ))}
          <button className="card card-flat card-interactive stack-sm" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 'var(--space-6) var(--space-4)', minHeight: 170 }}
            onClick={() => navigate('/onboarding')}>
            <span className="avatar" style={{ width: 64, height: 64, background: 'var(--c-surface)', color: 'var(--c-text-2)', border: '1px dashed var(--c-border-strong)' }}><Plus /></span>
            <strong className="muted" style={{ marginTop: 'var(--space-2)' }}>{t('profiles.add')}</strong>
          </button>
        </div>
      </div>
    </div>
  )
}
