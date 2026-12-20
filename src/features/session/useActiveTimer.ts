import { useLayoutEffect, useRef } from 'react'

/** Monotonic foreground time. A hidden tab never supplies fast-recall evidence. */
export function activeTimer() {
  let elapsed = 0
  let started: number | null = null
  let interrupted = false
  return {
    reset(now: number, hidden: boolean) {
      elapsed = 0
      started = hidden ? null : now
      interrupted = hidden
    },
    visibility(now: number, hidden: boolean) {
      if (hidden) {
        if (started !== null) elapsed += now - started
        started = null
        interrupted = true
      } else started ??= now
    },
    read(now: number) {
      return { ms: elapsed + (started === null ? 0 : now - started), interrupted }
    },
  }
}

export function useActiveTimer(key: string | undefined) {
  const ref = useRef(activeTimer())
  useLayoutEffect(() => {
    const clock = ref.current
    clock.reset(performance.now(), document.hidden)
    const update = () => clock.visibility(performance.now(), document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [key])
  return ref
}
