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
      if (reg) setInterval(() => { reg.update().catch(() => undefined) }, 60 * 60 * 1000)
    },
  })
  useEffect(() => {
    if (needRefresh) toast(t('update.available'), { label: t('update.reload'), run: () => updateServiceWorker(true) }, 0)
  }, [needRefresh]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (offlineReady) toast(t('offline.ready')) }, [offlineReady]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
