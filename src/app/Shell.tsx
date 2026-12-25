import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, BookOpen, Compass, Home, Repeat2, Library, Settings, Users } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useProfile, useT } from '../state/hooks'
import { Avatar, SettingsButton } from '../components/ui'
import { db } from '../db/db'
import { isDue } from '../db/repo'
import { isRelearnDue } from '../engine/relearn'
import { dateKey } from '../lib/date'
import { useApp } from '../state/app'

export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <rect width="512" height="512" rx="112" fill="var(--c-ink)" />
      <path d="M168 128h56v200h128v56H168z" fill="var(--c-bg)" />
      <circle cx="340" cy="168" r="40" fill="var(--c-accent)" />
    </svg>
  )
}

export function Shell() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const openSettings = useApp(s => s.openSettings)
  const setActive = useApp((s) => s.setActiveProfile)
  // One bulk read is faster than counting row by row with a cursor.
  const counts = useLiveQuery(async () => {
    const states = await db.wordStates.where('profileId').equals(p.id).toArray()
    const now = Date.now(), today = dateKey(now)
    return {
      due: states.filter(s => isDue(s, now)).length,
      lasting: states.filter(s => isRelearnDue(s, today)).length,
    }
  }, [p.id, pathname])
  const items = [
    { to: '/', icon: Home, label: t('nav.today'), end: true },
    { to: '/learn', icon: BookOpen, label: t('nav.learn'), count: counts?.due || undefined },
    { to: '/lasting', icon: Repeat2, label: t('nav.lasting'), count: counts?.lasting || undefined },
    { to: '/practice', icon: Compass, label: t('nav.practice') },
    { to: '/progress', icon: BarChart3, label: t('nav.progress') },
    { to: '/words', icon: Library, label: t('nav.words') },
  ]
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Sidebar">
        <div className="brand"><BrandMark /> LEXORA</div>
        <nav className="nav" aria-label="Main">
          {items.map(({ to, icon: Icon, label, end, count }) => (
            <NavLink key={to} to={to} end={end} className="nav-item">
              <Icon /> {label} {count ? <span className="count">{count}</span> : null}
            </NavLink>
          ))}
          <button className="nav-item" style={{ border: 0, background: 'transparent' }} onClick={() => openSettings(true)}><Settings /> {t('nav.settings')}</button>
        </nav>
        <div className="sidebar-footer">
          <button className="nav-item" style={{ width: '100%', border: 0, background: 'transparent' }}
            onClick={() => { setActive(null); navigate('/profiles') }}>
            <Avatar name={p.name} color={p.color} size={24} />
            <span className="grow" style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
            <Users />
          </button>
        </div>
      </aside>
      <main className="main" id="main">
        {pathname !== '/settings' && <SettingsButton className="icon-btn main-settings" />}
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Main">
        {items.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end} className="tab"><Icon />{label}</NavLink>
        ))}
      </nav>
    </div>
  )
}
