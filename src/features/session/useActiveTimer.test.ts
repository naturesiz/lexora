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

it('stops while settings are open without counting as an interruption', () => {
  const timer = activeTimer()
  timer.reset(0, false)
  timer.hold(1000, true)
  timer.visibility(5000, true)
  timer.visibility(6000, false)
  expect(timer.read(9000).ms).toBe(1000)
  timer.hold(9000, false)
  expect(timer.read(9500).ms).toBe(1500)

  timer.reset(10000, false)
  timer.hold(11000, true)
  timer.hold(20000, false)
  expect(timer.read(20500)).toEqual({ ms: 1500, interrupted: false })
})
