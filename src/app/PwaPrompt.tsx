import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useApp } from '../state/app'
import { useT } from '../state/hooks'

/**
 * Service worker registration with an explicit "Update" prompt.
 * Updating only swaps cached app files; IndexedDB user data is never touched.
 */
export function PwaPrompt() {
  const t = useT()
  const toast = useApp((s) => s.toast)
  const { needRefresh: [needRefresh], offlineReady: [offlineReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => { if (navigator.onLine) reg.update().catch(() => undefined) }
      // Installed iOS apps are usually resumed rather than reloaded, so also check when the app comes back to the foreground.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      setInterval(check, 60 * 60 * 1000)
    },
  })
  useEffect(() => {
    if (needRefresh) toast(t('update.available'), { label: t('update.reload'), run: () => updateServiceWorker(true) }, 0)
  }, [needRefresh]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (offlineReady) toast(t('offline.ready')) }, [offlineReady]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
