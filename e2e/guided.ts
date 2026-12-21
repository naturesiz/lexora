import { expect, type Page } from '@playwright/test'

export async function buildExample(page: Page, dungeon = false) {
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click()
  if (dungeon) {
    if (await page.getByRole('button', { name: 'Show the word', exact: true }).count()) await tap('Show the word')
    await tap('Spot the difference')
    await tap('A dark stone room under the castle where prisoners were kept')
    await tap('An underground cell with an iron door in an old fortress')
    await tap('Check')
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
