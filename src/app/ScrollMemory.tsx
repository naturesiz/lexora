import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const places = new Map<string, number>()
const GIVE_UP = 3000

/** A new screen opens at its top. Going back returns to the place the learner left. */
export function ScrollMemory() {
  const { key, pathname } = useLocation()
  const type = useNavigationType()
  // Filters replace the entry of the screen they are on. Only a new screen may move the page.
  useLayoutEffect(() => {
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
  }, [pathname])
  useLayoutEffect(() => {
    const target = type === 'POP' ? places.get(key) ?? 0 : 0
    let restoring = target > 0
    const save = () => { if (!restoring) places.set(key, window.scrollY) }
    // The screen reads its data first and grows afterwards.
    const restore = () => {
      if (!restoring) return
      window.scrollTo(0, target)
      if (Math.abs(window.scrollY - target) < 2) stop()
    }
    const observer = restoring && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(restore) : undefined
    const stop = () => { restoring = false; observer?.disconnect() }
    observer?.observe(document.getElementById('root') ?? document.body)
    const main = document.getElementById('main')
    if (main) observer?.observe(main)
    const timer = setTimeout(stop, GIVE_UP)
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    for (const e of events) window.addEventListener(e, stop, { passive: true })
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      stop()
      clearTimeout(timer)
      for (const e of events) window.removeEventListener(e, stop)
      window.removeEventListener('scroll', save)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
