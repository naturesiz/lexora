import { lazy, Suspense, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Dialog, Toasts } from '../components/ui'
import { useApp } from '../state/app'
import { useActiveProfile, useT } from '../state/hooks'

const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'))

/** Settings over the current screen. The screen stays mounted, so a lesson, story or draft continues where it was. */
export function SettingsPanel() {
  const t = useT()
  const profile = useActiveProfile()
  const { pathname } = useLocation()
  const open = useApp(s => s.settingsOpen)
  const show = useApp(s => s.openSettings)
  useEffect(() => () => show(false), [pathname, profile?.id, show])
  // A modal dialog covers everything outside it, messages included.
  if (!open || !profile) return <Toasts />
  return (
    <Dialog page open onClose={() => show(false)} title={t('settings.title')}>
      <Suspense fallback={null}>
        <SettingsScreen key={profile.id} panel duringSession={/^\/(session|placement)/.test(pathname)} />
      </Suspense>
      <Toasts />
    </Dialog>
  )
}
