import { readFileSync } from "node:fs"
import { expect, test as base, type Page } from '@playwright/test'

const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors: string[] = []
    page.context().on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.context().on('weberror', event => errors.push(event.error().message))
    await runTest(page)
    expect(errors).toEqual([])
  },
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function createProfile(page: Page, name: string) {
  await page.goto('/')
  await page.getByText('Add profile').click()
  await page.getByRole('textbox').fill(name)
  await button(page, 'Create profile').click()
  await button(page, 'Skip for now').click()
  await expect(page.getByRole('heading', { name: new RegExp(', ' + name + '$') })).toBeVisible()
  await expect(page.getByText("Today's plan").first()).toBeVisible()
}

test.beforeEach(async ({ page }) => createProfile(page, 'Mira'))

test('hold the current step after a failed storage write and retry it once', async ({ page }) => {
  await page.goto('/#/session/learn?word=family&n=1')
  await button(page, 'Got it').click()
  const correct = page.getByRole('group').getByText('aile', { exact: true })
  await expect(correct).toBeVisible()
  // Fail the daily counter after the answer and stage writes. The transaction must abort.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'dailyStats') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Full', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  await correct.click()
  await expect(page.getByRole('alert')).toContainText('Progress could not be saved')
  await expect(button(page, 'Continue')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/· 1\/6/)).toBeVisible()
  await button(page, 'Retry saving').click()
  await button(page, 'Continue').click()
  await expect(page.getByText(/· 2\/6/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/· 2\/6/)).toBeVisible()
})

test('show placement results only after a failed final save is retried', async ({ page }) => {
  await page.goto('/#/placement')
  await button(page, 'Start').click()
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'placements') {
        IDBObjectStore.prototype.add = add
        throw new DOMException('Full', 'QuotaExceededError')
      }
      return add.apply(this, args)
    }
  })
  for (let i = 0; i < 20; i++) {
    await expect(page.getByText(i + '/20', { exact: true })).toBeVisible()
    await button(page, "I don't know").click()
  }
  const result = page.getByText('Your estimated level', { exact: true })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(result).toHaveCount(0)
  await button(page, 'Retry saving').click()
  await expect(result).toBeVisible()
})

test('retry the last step, graduate and review the due flashcard', async ({ page }) => {
  await graduateFamily(page)

  await page.clock.setFixedTime(new Date(Date.now() + 7 * 86400000))
  await page.goto('/#/learn')
  await button(page, 'Flashcards').click()
  await button(page, 'Show answer').click()
  for (const name of ['Again', 'Hard', 'Good', 'Easy']) {
    await expect(page.getByRole('button', { name: new RegExp('^' + name) })).toBeEnabled()
  }
  await page.getByRole('button', { name: /^Good/ }).click()
  await expect(page.getByText('1 reviews')).toBeVisible()
  await expect(page.getByText('Your self-ratings')).toBeVisible()
  for (const label of ['Again · 0', 'Hard · 0', 'Good · 1', 'Easy · 0']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible()
  }
  await expect(page.getByText(/% correct/)).toHaveCount(0)
})

test('change interface language and control Turkish examples', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.getByText(/Daily reminders are unavailable/)).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Daily reminder' })).toHaveCount(0)
  await page.getByText('Türkçe', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ayarlar' })).toBeVisible()
  await page.goto('/#/words/family')
  const translation = page.getByText('Ailem denize yakın küçük bir kasabada yaşıyor.')
  await expect(translation).toBeHidden()
  await button(page, 'Türkçesi').first().click()
  await expect(translation).toBeVisible()
  await page.goto('/#/settings')
  await page.getByText('English', { exact: true }).click()
  const toggle = page.getByRole('switch', { name: 'Turkish translation under sentences' })
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await page.goto('/#/words/family')
  await expect(page.getByText('aile', { exact: true }).first()).toBeVisible()
  await expect(button(page, 'Turkish')).toHaveCount(0)
})

test('restore a downloaded profile alongside a new profile', async ({ page }) => {
  await page.goto('/#/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('main').getByRole('button', { name: 'Mira', exact: true }).click()
  const path = await (await download).path()
  // Simulate a new device. Backup restore merges records by their original IDs.
  await page.goto('about:blank')
  await page.context().setStorageState({ cookies: [], origins: [] })
  await createProfile(page, 'Leo')
  await page.goto('/#/settings')
  await page.locator('input[type=file]').setInputFiles(path)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Mira')
  await button(page, 'Cancel').click()
  await expect(dialog).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(dialog).toContainText('Records to add or update — 1')
  await dialog.getByRole('button', { name: 'Restore from backup' }).click()
  await expect(page.getByText(/^Restored: [1-9]/)).toBeVisible()
  await button(page, 'Switch profile').click()
  await expect(page.getByRole('heading', { name: "Who's learning?" })).toBeVisible()
  await expect(page.getByText('Leo', { exact: true })).toBeVisible()
  await page.getByText('Mira', { exact: true }).click()
  await expect(page.getByRole('heading', { name: /, Mira$/ })).toBeVisible()
})

test('reload offline and open a previously unvisited word', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: /, Mira$/ })).toBeVisible()
  await page.goto('/#/words/family')
  await expect(page.getByText('aile', { exact: true }).first()).toBeVisible()
})

test('refuse a newer backup version without offering to merge', async ({ page }) => {
  await page.goto('/#/settings')
  await page.locator('input[type=file]').setInputFiles({
    name: 'future.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'lexora', format: 1, schemaVersion: 999 })),
  })
  await expect(page.getByText(/This backup version is unsupported/)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('textbox')).toHaveValue('Mira')
})

async function graduateFamily(page: Page) {
  await page.goto('/#/session/learn?word=family&n=1')
  await button(page, 'Got it').click()
  async function advance(feedback = 'Correct') {
    await expect(page.getByText(feedback, { exact: true })).toBeVisible()
    await button(page, 'Continue').click()
  }
  async function choose(answer: string) {
    await page.getByRole('group').getByText(answer, { exact: true }).click()
    await advance()
  }
  async function typeAnswer(answer: string) {
    await page.getByRole('textbox').fill(answer)
    await button(page, 'Check').click()
  }
  await choose('aile')
  await choose('In a small town near the sea')
  await choose('family')
  await typeAnswer('family')
  await advance()
  await expect(page.getByText(/· 5\/6/)).toBeVisible()
  await button(page, "I don't know").click()
  await advance('No problem — here it is')
  await expect(page.getByText(/· 5\/6/)).toBeVisible()
  await choose('family')
  await expect(page.getByText(/· 6\/6/)).toBeVisible()
  await typeAnswer('garden')
  await advance('Not quite')
  await expect(page.getByRole('textbox')).toHaveValue('')
  await typeAnswer('family')
  await advance()
  await expect(page.getByText('Session complete')).toBeVisible()
  await expect(page.getByText('1 words entered spaced repetition')).toBeVisible()
}

test('Nature checks yesterday before new words and saves a failed quick test', async ({ page }) => {
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  await graduateFamily(page)
  await page.clock.setFixedTime(new Date(Date.now() + 86400000))
  await button(page, 'Back to Today').click()
  await expect(page.getByText('Nature · Quick review').first()).toBeVisible()
  await expect(page.getByText('Nature · Quick review · About 1 min', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('About 5 min', { exact: true }).first()).toBeVisible()
  await page.goto('/#/session/learn')
  await expect(page).toHaveURL(/source=nature/)
  await button(page, "I don't know").click()
  await button(page, 'Continue').click()
  await expect(page.getByText('1 reviews')).toBeVisible()
  await page.reload()
  await page.goto('/#/learn')
  await button(page, 'Learn 3 new words').click()
  await expect(button(page, 'Got it')).toBeVisible()
})

test('timed exam reports an unanswered paper and freezes its summary', async ({ page }) => {
  await page.clock.install()
  await page.goto('/#/session/quiz?preset=exam&exam=mixed')
  await expect(button(page, "I don't know")).toBeVisible()
  await button(page, "I don't know").click()
  await button(page, 'Continue').click()
  await page.clock.fastForward(601000)
  await expect(page.getByText('Session complete')).toBeVisible()
  await expect(page.getByText(/^Answered 0 of [1-9]/)).toBeVisible()
  await expect(page.getByText(/^0 incorrect · [1-9]\d* unanswered$/)).toBeVisible()
  await expect(page.getByText('0% correct', { exact: true })).toBeVisible()
  const summary = await page.locator('.summary-hero').innerText()
  await page.clock.fastForward(60000)
  expect(await page.locator('.summary-hero').innerText()).toBe(summary)
})

for (const accept of [true, false]) {
  test('advanced vocabulary check ' + (accept ? 'accepted' : 'declined'), async ({ page }) => {
    const answers = new Map<string, string>()
    for (const level of ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']) {
      const pack = JSON.parse(readFileSync('content/packs/vocab-' + level + '.json', 'utf8'))
      for (const item of pack.items) answers.set(item.word, item.tr)
    }
    await page.goto('/#/placement')
    await button(page, 'Start').click()
    for (let i = 0; i < 20; i++) {
      await expect(page.getByText(i + '/20', { exact: true })).toBeVisible()
      if (i < 6) {
        const word = await page.locator('.q-prompt').innerText()
        await page.getByRole('group').getByText(answers.get(word)!, { exact: true }).click()
      } else await button(page, "I don't know").click()
    }
    await expect(page.getByText(/Try 2 more questions/)).toBeVisible()
    if (accept) {
      await button(page, 'Try extra questions').click()
      for (let i = 0; i < 2; i++) {
        await expect(page.getByText(i + '/2', { exact: true })).toBeVisible()
        await button(page, "I don't know").click()
      }
    } else await button(page, 'Save current results').click()
    await expect(page.getByText('Your estimated level', { exact: true })).toBeVisible()
    await expect(page.getByText(accept ? '6/8' : '6/6', { exact: true })).toBeVisible()
    await expect(page.getByText(/Estimated range/)).toHaveCount(4)
  })
}
