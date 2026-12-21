import { useLayoutEffect, useRef } from 'react'
import { useApp } from '../../state/app'

/** Monotonic foreground time. A hidden tab never supplies fast-recall evidence. */
export function activeTimer() {
  let elapsed = 0
  let started: number | null = null
  let interrupted = false
  let held = false
  return {
    /** Settings are open. The clock stops, but the learner did not leave, so the answer still counts. */
    hold(now: number, on: boolean) {
      if (on === held) return
      if (on && started !== null) elapsed += now - started
      held = on
      started = on || document.hidden ? null : now
    },
    reset(now: number, hidden: boolean) {
      elapsed = 0
      started = hidden || held ? null : now
      interrupted = hidden
    },
    visibility(now: number, hidden: boolean) {
      if (hidden) {
        if (started !== null) elapsed += now - started
        started = null
        interrupted = true
      } else if (!held) started ??= now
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
    const hold = () => clock.hold(performance.now(), useApp.getState().settingsOpen)
    hold()
    const release = useApp.subscribe(hold)
    document.addEventListener('visibilitychange', update)
    return () => {
      release()
      document.removeEventListener('visibilitychange', update)
    }
  }, [key])
  return ref
}
