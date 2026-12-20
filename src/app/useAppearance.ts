import { profileLanguage } from '../state/hooks'
import { useEffect } from 'react'
import type { Profile } from '../db/types'

/** Applies theme, font scale and motion preference from the active profile to <html>. */
export function useAppearance(p: Profile | null | undefined) {
  const theme = p?.settings.theme ?? 'system'
  const scale = p?.settings.fontScale ?? 1
  const reduce = p?.settings.reduceMotion ?? false
  const lang = profileLanguage(p)
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      root.dataset.theme = dark ? 'dark' : 'light'
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#111113' : '#F7F6F3'))
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => { document.documentElement.style.setProperty('--font-scale', String(scale)) }, [scale])
  useEffect(() => { document.documentElement.dataset.motion = reduce ? 'reduced' : 'full' }, [reduce])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
}
