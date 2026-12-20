import { expect, it } from 'vitest'
import { activeTimer } from './useActiveTimer'

it('excludes background intervals and resets for another prompt or completed audio', () => {
  const timer = activeTimer()
  timer.reset(0, false)
  timer.visibility(1000, true)
  timer.visibility(1200, true)
  timer.visibility(61000, false)
  expect(timer.read(62000)).toEqual({ ms: 2000, interrupted: true })
  timer.reset(62000, false)
  expect(timer.read(62900)).toEqual({ ms: 900, interrupted: false })
  timer.reset(63000, true)
  expect(timer.read(80000)).toEqual({ ms: 0, interrupted: true })
})
