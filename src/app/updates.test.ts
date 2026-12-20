import { safeToReload } from './updates'

it('defers reloads throughout lessons, placement and interactive practice', () => {
  for (const route of ['/session/learn', '/session/quiz', '/session/review', '/placement',
    '/practice/stories/1', '/practice/sim/1', '/practice/exam', '/onboarding', '/future-session']) {
    expect(safeToReload(route), route).toBe(false)
  }
})

it('allows an explicit update on Today and Settings', () => {
  expect(safeToReload('/')).toBe(true)
  expect(safeToReload('/settings')).toBe(true)
})
