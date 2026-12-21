import { expect, type Page } from '@playwright/test'

export async function buildExample(page: Page, dungeon = false) {
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click()
  if (dungeon) {
    await tap('Spot the difference')
    await tap('A dark cell beneath a castle.')
  }
  await tap('Build the sentence')
  await expect(page.getByRole('textbox')).toHaveCount(0)
  const pieces = dungeon
    ? ['the guard', 'heard two', 'knocks from', 'the', 'dungeon', 'below the', 'castle']
    : ['my', 'family', 'lives in', 'a small', 'town near', 'the sea']
  for (const piece of pieces) await tap(piece)
  await tap('Check')
  await tap('Continue practice')
}
