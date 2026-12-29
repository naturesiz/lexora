import { buildExample } from './guided.js'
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
  const add = page.getByText('Add profile')
  await add.waitFor()
  if (test.info().title.startsWith('searches the entire')) {
    const scripts = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(r => (r as PerformanceResourceTiming).initiatorType === 'script').map(r => r.name))
    console.log('Initial scripts', scripts)
  }
  await add.click()
  await page.getByRole('textbox').fill(name)
  await button(page, 'Create profile').click()
  await button(page, 'Skip for now').click()
  await expect(page.getByRole('heading', { name: new RegExp(', ' + name + '$') })).toBeVisible()
  await expect(page.getByText("Today's plan").first()).toBeVisible()
}

test.beforeEach(async ({ page, context }) => {
  // Without recordings the app must fall back to the device voice, which these tests observe.
  // The recording tests below remove this route.
  await context.route('**/audio/**', route => route.fulfill({ contentType: 'text/html', body: '' }))
  // Chromium headless has no installed speech engine. Model successful playback by default.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { text: string; constructor(text: string) { this.text = text } } })
    const voice = { name: 'Test', lang: 'en-GB', localService: true, voiceURI: 'test' }
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [voice],
      cancel: () => {},
      speak(u: SpeechSynthesisUtterance) {
        u.onstart?.({} as SpeechSynthesisEvent)
        u.onend?.({} as SpeechSynthesisEvent)
      },
    })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
  })
  await createProfile(page, 'Mira')
})

test('hold the current step after a failed storage write and retry it once', async ({ page }) => {
  await page.goto('/#/session/learn?word=family&n=1')
  await buildExample(page)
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
  await expect(page.getByRole('heading', { name: 'family' })).toBeVisible()
  await buildExample(page)
  await expect(page.getByText(/· 2\/6/)).toBeVisible()
})

test('searches the entire library and reveals matches beyond 300', async ({ page }) => {
  await page.goto('/#/words')
  const rows = Array.from({ length: 301 }, (_, i) => ({ word: 'extraentry' + i, tr: 'örnek' }))
  page.once('dialog', dialog => dialog.accept())
  await page.locator('input[type=file]').setInputFiles({
    name: 'words.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rows)),
  })
  const search = page.getByRole('searchbox')
  await search.fill('extraentry')
  const more = button(page, 'Show more words')
  await more.click()
  await expect(page.locator('.list-row-link')).toHaveCount(301)
  await search.fill('extraentry300')
  await expect(page.locator('.list-row-link')).toHaveCount(1)
  await search.fill('extraentry')
  await expect(more).toBeVisible()
})

test('keeps the search and the place in the dictionary, and opens other tabs at the top', async ({ page }) => {
  const top = () => page.evaluate(() => Math.round(window.scrollY))
  await page.goto('/#/words')
  const rows = page.locator('.list-row-link')
  await expect(rows).toHaveCount(300)
  const row = rows.nth(120)
  await row.scrollIntoViewIfNeeded()
  await expect.poll(top).toBeGreaterThan(2000)
  const word = (await row.locator('strong').textContent())!.trim()
  expect(word).not.toBe('')
  await row.click()
  await expect(page.getByRole('heading', { level: 2, name: word, exact: true })).toBeVisible()
  expect(await top()).toBe(0)
  await button(page, 'Back').click()
  await expect(row).toBeInViewport()
  await page.getByRole('link', { name: 'Progress' }).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Progress', level: 1 })).toBeVisible()
  await expect.poll(top).toBe(0)
  await page.goto('/#/words')
  const search = page.getByRole('searchbox')
  await search.fill('dungeon')
  await expect(rows).toHaveCount(1)
  await rows.first().click()
  await button(page, 'Back').click()
  await expect(search).toHaveValue('dungeon')
  await expect(rows).toHaveCount(1)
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
  await page.goto('/#/settings')
  for (const label of ['Reset learning data', 'Reset level']) {
    await expect(button(page, 'Retake test')).toBeVisible()
    await button(page, label).click()
    await page.getByRole('dialog').getByRole('button', { name: label }).click()
    await expect(page.getByText(label === 'Reset level' ? 'Level reset.' : 'Learning data reset.', { exact: true })).toBeVisible()
    await page.reload()
  }
  await expect(button(page, 'Take the placement test')).toBeVisible()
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

async function graduateFamily(page: Page, nature = false) {
  const end = nature ? 8 : 6
  await page.goto('/#/session/learn?word=family&n=1')
  await buildExample(page)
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
  await expect(page.getByText(`· 5/${end}`)).toBeVisible()
  await button(page, "I don't know").click()
  await advance('No problem — here it is')
  await expect(page.getByText(`· 5/${end}`)).toBeVisible()
  await choose('family')
  await expect(page.getByText(`· 6/${end}`)).toBeVisible()
  await typeAnswer('garden')
  await advance('Not quite')
  await expect(page.getByRole('textbox')).toHaveValue('')
  await typeAnswer('family')
  await advance()
  if (nature) {
    await expect(page.getByText('big _____')).toBeVisible()
    await typeAnswer('family')
    await advance()
    await expect(page.getByText('Recall without hints · 8/8')).toBeVisible()
    await expect(button(page, 'Hint')).toHaveCount(0)
    await typeAnswer('famliy')
    await advance('Not quite')
    await page.reload()
    await expect(page.getByRole('region', { name: 'Memory scene' })).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await buildExample(page)
    await expect(page.getByText('big _____')).toBeVisible()
    await typeAnswer('family')
    await advance()
    await typeAnswer('familx')
    await advance('Not quite')
    await expect(page.getByText('Recall without hints · 8/8')).toBeVisible()
    await typeAnswer('family')
    await advance()
    await expect(page.getByText(/Tomorrow you’ll check/)).toBeVisible()
  }
  await expect(page.getByText('Session complete')).toBeVisible()
  await expect(page.getByText('1 words entered spaced repetition')).toBeVisible()
}

test('Nature teaches first and keeps yesterday’s quick test separate', async ({ page }) => {
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  await graduateFamily(page, true)
  await page.clock.setFixedTime(new Date(Date.now() + 86400000))
  await button(page, 'Back to Today').click()
  await expect(page.getByText('Nature · Quick review').first()).toBeVisible()
  await expect(page.getByText('Nature · New words · About 4 min', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('About 5 min', { exact: true }).first()).toBeVisible()
  await button(page, 'Start').click()
  await expect(page).toHaveURL(/session\/learn/)
  await expect(page.getByRole('heading', { name: 'morning' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Memory scene' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await page.goto('/#/learn')
  await expect(button(page, 'Learn 3 new words')).toBeEnabled()
  await page.getByRole('link', { name: 'Nature · Quick review' }).click()
  await expect(page).toHaveURL(/source=nature/)
  await expect(page.getByText('Previous days · Quick review')).toBeVisible()
  const definition = page.getByText(/a group of people who are related/i)
  await expect(page.getByRole('textbox')).toBeVisible()
  await expect(definition).toHaveCount(0)
  await expect(button(page, 'Show first letter')).toHaveCount(0)
  await button(page, 'Show English definition').click()
  await expect(definition).toBeVisible()
  await button(page, 'Show first letter').click()
  await expect(page.getByText('f····· (6)', { exact: true })).toBeVisible()
  await button(page, "I don't know").click()
  await button(page, 'Continue').click()
  await expect(page.getByText('1 reviews')).toBeVisible()
  await expect(page.getByText(/Questions with hints · 1/)).toBeVisible()
  await page.reload()
  await page.goto('/#/learn')
  await button(page, 'Learn 3 new words').click()
  await expect(button(page, 'Build the sentence')).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.now() + 2 * 86400000))
  await page.goto('/#/session/review?source=nature&mode=quiz')
  await page.getByRole('group').getByText('family', { exact: true }).click()
  await button(page, 'Continue').click()
  await expect(page.getByText(/Written correctly without help · 0/)).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.now() + 3 * 86400000))
  await page.goto('/#/session/learn')
  await expect(button(page, 'Build the sentence')).toBeVisible()
  await page.goto('/#/')
  await page.getByText('Nature · Quick review', { exact: true }).click()
  await expect(page).toHaveURL(/source=nature/)
  await page.getByRole('textbox').fill('family')
  await button(page, 'Check').click()
  await button(page, 'Continue').click()
  await expect(page.getByText(/Written correctly without help · 1 · Questions with hints · 0/)).toBeVisible()
  await page.goto('/#/progress')
  await expect(page.getByText('Correct without help · 0/1')).toBeVisible()
  await expect(page.getByText(/With hints · 1/)).toBeVisible()
  await expect(page.getByText('No written tests yet')).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.now() + 7 * 86400000))
  await page.goto('/#/session/review?source=nature&mode=quiz')
  await page.getByRole('textbox').fill('family')
  await button(page, 'Check').click()
  await button(page, 'Continue').click()
  await expect(page.getByText('Session complete')).toBeVisible()
  await page.goto('/#/progress')
  await page.reload()
  await expect(page.getByText('Correct without help · 1/1')).toBeVisible()
  await expect(page.getByText(/on day 1 · 0, on day 7 · 1/)).toBeVisible()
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

test('failed playback can be retried or left unscored', async ({ page }) => {
  await page.evaluate(() => {
    const play = speechSynthesis.speak.bind(speechSynthesis)
    let attempts = 0
    speechSynthesis.speak = u => {
      if (++attempts === 2) play(u)
      else u.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent)
    }
  })
  await page.goto('/#/session/quiz?preset=skill&skill=listening&n=2')
  await expect(button(page, "I don't know")).toHaveCount(0)
  await button(page, 'Retry audio').click()
  await button(page, "I don't know").click()
  await button(page, 'Continue').click()
  await button(page, 'Skip without scoring').click()
  await expect(page.getByText('0 / 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Unscored audio items · 1')).toBeVisible()
})

test('unavailable speech cannot create a listening result during placement', async ({ page }) => {
  await page.evaluate(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined }) })
  await page.goto('/#/placement')
  await button(page, 'Start').click()
  for (let i = 0; i < 20; i++) {
    await expect(page.getByText(i + '/20', { exact: true })).toBeVisible()
    await button(page, i < 16 ? "I don't know" : 'Skip without scoring').click()
  }
  await expect(page.getByText('Not assessed', { exact: true })).toBeVisible()
  await expect(page.getByText('0/4', { exact: true })).toHaveCount(1)
})

test('dialog contains keyboard focus and returns it on Escape', async ({ page }) => {
  await page.goto('/#/settings')
  const trigger = button(page, 'Reset learning data')
  await trigger.focus()
  await trigger.click()
  const dialog = page.getByRole('dialog')
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Reset learning data' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('settings touch targets and contrast at enlarged text sizes', async ({ page }, info) => {
  if (info.project.name === 'desktop') await page.setViewportSize({ width: 1180, height: 820 })
  await page.goto('/#/settings')
  await button(page, 'A++').click()
  await expect(button(page, 'A++')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Blue')).toBeVisible()
  for (const theme of ['Dark', 'Light']) {
    await button(page, theme).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase())
    const contrast = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      // Resolve minified shorthand and other CSS colour syntaxes to sRGB bytes.
      const ctx = document.createElement('canvas').getContext('2d')!
      function luminance(token: string) {
        const color = style.getPropertyValue(token).trim()
        if (!CSS.supports('color', color)) throw new Error(token)
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
        const pixels = ctx.getImageData(0, 0, 1, 1).data
        return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
          const c = pixels[index]! / 255
          return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
        }, 0)
      }
      const a = luminance('--c-text-3')
      return Math.min(...['--c-bg', '--c-surface', '--c-surface-2', '--c-surface-3'].map(token => {
        const b = luminance(token)
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      }))
    })
    expect(contrast).toBeGreaterThanOrEqual(4.5)
  }
  await button(page, 'Türkçe').click()
  await expect(button(page, 'Mavi')).toBeVisible()
  expect(await page.locator('.profile-colors button, .btn-sm, .switch, .segmented button').evaluateAll(nodes =>
    nodes.filter(n => n.clientWidth && (n.getBoundingClientRect().width < 44 || n.getBoundingClientRect().height < 44))
      .map(n => n.outerHTML.slice(0, 120)))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('a hidden minute cannot become fast recall or active question time', async ({ page }) => {
  await page.goto('/#/session/learn?word=family&n=1')
  await buildExample(page)
  const correct = page.getByRole('group').getByText('aile', { exact: true })
  await expect(correct).toBeVisible()
  await page.evaluate(() => {
    const now = performance.now.bind(performance)
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    performance.now = () => now() + 60000
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await correct.click()
  await button(page, 'Continue').click()
  await expect(page.getByText(/· 2\/6/)).toBeVisible()
  const attempt = await firstAttempt(page)
  expect(attempt.unassisted).toBe(false)
  expect(attempt.ms).toBeGreaterThanOrEqual(0)
  expect(attempt.ms).toBeLessThan(60000)
})

test('timing includes dialogue choices outside the standard quiz', async ({ page }) => {
  await page.goto('/#/practice/sim')
  await page.locator('a[href*="/practice/sim/"]').first().click()
  const option = page.locator('.options .option').first()
  await expect(option).toBeVisible()
  await option.click()
  await expect.poll(async () => (await firstAttempt(page))?.ms).toBeGreaterThan(0)
})

async function firstAttempt(page: Page) {
  return page.evaluate(async () => {
    const id = localStorage.getItem('lexora.activeProfile')!
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('lexora')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<{ ms: number; unassisted: boolean }>((resolve, reject) => {
        const request = db.transaction('attempts').objectStore('attempts').index('profileId').get(id)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    } finally { db.close() }
  })
}

test('Nature presents word-specific cues on a tablet and stays within the screen', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  for (const [id, cue] of [['quiet', /its opposite, “noisy”/], ['buy', /I need to buy some bread/], ['family', /say this phrase aloud/]] as const) {
    await page.goto('/#/session/learn?word=' + id + '&n=3')
    await expect(page.getByText('0/27', { exact: true })).toBeVisible()
    await expect(page.getByText(cue).first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.goto('/#/settings')
  }
})

test('memory scenes load offline, speak only English and disappear before testing', async ({ page }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.getByText("Today's plan").first().waitFor()
  await page.context().setOffline(true)
  const scene = page.getByRole('region', { name: 'Memory scene' })
  for (const id of ['cheap', 'morning', 'buy', 'dungeon']) {
    await page.goto('/#/words/' + id)
    await expect(scene.locator('img')).toHaveAttribute('src', new RegExp(id + '.svg$'))
    await expect.poll(() => scene.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await expect(scene.getByText('DAN · CIN')).toBeVisible()
  await page.evaluate(() => {
    const speak = window.speechSynthesis.speak.bind(window.speechSynthesis)
    window.speechSynthesis.speak = u => { document.title = u.text; speak(u) }
  })
  await button(page, 'Listen to the English pronunciation').click()
  await expect(page).toHaveTitle('dungeon')
  await button(page, 'Hide scene').click()
  await expect(scene.locator('img')).toHaveCount(0)
  await button(page, 'Show scene').click()
  await expect(scene.locator('img')).toBeVisible()
  await page.goto('/#/session/learn?word=dungeon&n=1')
  await expect(button(page, 'Show the word')).toBeVisible()
  await expect(scene).toBeVisible()
  await buildExample(page, true)
  await expect(page.getByText('d · n g · · n')).toBeVisible()
  await expect(scene).toHaveCount(0)
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/session/learn?word=dungeon&n=1')
  await expect(scene).toBeVisible()
  await expect(page.getByRole('heading', { name: 'dungeon' })).toBeInViewport()
  await expect(scene.locator('img')).toBeInViewport({ ratio: 0.95 })
  await buildExample(page, true)
  await expect(page.getByText('d · n g · · n')).toBeVisible()
  await expect(scene).toHaveCount(0)
})

test('the word page shows every example sentence', async ({ page }) => {
  for (const [id, count] of [['family', 6], ['lend', 6], ['dungeon', 2]] as const) {
    await page.goto('/#/words/' + id)
    await expect(page.locator('.present-word')).toHaveText(id)
    await expect(page.locator('.flash-example')).toHaveCount(count)
  }
})

test('filter scenes, play and replay offline, respect motion preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.getByText("Today's plan").first().waitFor()
  await page.context().setOffline(true)
  await page.goto('/#/words')
  await button(page, 'Memory scenes').click()
  const links = page.locator('a[href*="/words/"]')
  await expect(links).toHaveCount(300)
  await button(page, 'Show more words').click()
  await expect(links).toHaveCount(600)
  await button(page, 'Show more words').click()
  await expect(links).toHaveCount(654)
  await expect(button(page, 'Show more words')).toHaveCount(0)
  await links.filter({ hasText: 'dungeon' }).click()
  const img = page.locator('.memory-scene')
  await button(page, 'Play scene').click()
  await expect(img).toHaveAttribute('src', /^blob:/)
  const first = await img.getAttribute('src')
  await img.evaluate(el => (el as HTMLImageElement).decode())
  await button(page, 'Replay scene').click()
  await expect(img).not.toHaveAttribute('src', first!)
  await expect(img).toHaveAttribute('src', /^blob:/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(img).toHaveAttribute('src', /dungeon\.svg$/)
  await expect(button(page, 'Replay scene')).toHaveCount(0)
  await expect(button(page, 'Play scene')).toHaveCount(0)
  // The way back leads to the list as it was left.
  await page.goBack()
  await expect(links).toHaveCount(654)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#/settings')
  const motion = page.getByRole('switch', { name: 'Reduce motion' })
  await motion.click()
  await expect(motion).toHaveAttribute('aria-checked', 'true')
  await page.goto('/#/words/dungeon')
  await expect(img).toBeVisible()
  await expect(button(page, 'Play scene')).toHaveCount(0)
})

test('compare two English voices without saving until explicitly applied', async ({ page }) => {
  await page.addInitScript(() => {
    const voices = ['compact', 'enhanced'].map(voiceURI =>
      ({ name: 'Daniel', lang: 'en-GB', localService: true, voiceURI, default: false }))
    speechSynthesis.getVoices = () => voices
    const speak = speechSynthesis.speak.bind(speechSynthesis)
    speechSynthesis.speak = u => {
      document.title = u.voice?.voiceURI + '/' + u.text
      speak(u)
    }
  })
  await page.reload()
  await page.getByText("Today's plan").first().waitFor()
  await page.goto('/#/settings')
  const select = page.getByRole('combobox', { name: 'Voice', exact: true })
  await expect(select.locator('option').first()).toContainText('Emma')
  await select.selectOption('enhanced')
  await expect(page).toHaveTitle(/^enhanced\/Morning\./)
  await button(page, 'Use this voice').click()
  await expect(select).toHaveValue('enhanced')
  await select.selectOption('compact')
  await expect(page).toHaveTitle(/^compact\/Morning\./)
  await button(page, 'Hear saved voice').click()
  await expect(page).toHaveTitle(/^enhanced\/Morning\./)
  await button(page, 'Preview new voice').click()
  await expect(page).toHaveTitle(/^compact\/Morning\./)
  await page.reload()
  await expect(select).toHaveValue('enhanced')
  await select.selectOption('compact')
  await button(page, 'Use this voice').click()
  await expect(select).toHaveValue('compact')
  await page.reload()
  await expect(select).toHaveValue('compact')
})

test('scene audio is opt-in offline and stops for spoken English', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.getByText("Today's plan").first().waitFor()
  await page.context().setOffline(true)
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...params) {
      document.title = 'effect ' + this.buffer?.duration
      this.context.addEventListener('statechange', () => {
        if (this.context.state === 'closed') document.title = 'closed'
      })
      return start.apply(this, params)
    }
  })
  await page.goto('/#/words/dungeon')
  await button(page, 'Play scene').click()
  await expect(button(page, 'Replay scene')).toBeVisible()
  await expect(page).not.toHaveTitle(/^effect/)
  await button(page, 'Play with effects').click()
  await expect(page).toHaveTitle('effect 4')
  await button(page, 'Listen to the English pronunciation').click()
  await expect(page).toHaveTitle('closed')
  await page.evaluate(() => { Object.defineProperty(window, 'AudioContext', { value: undefined }) })
  await button(page, 'Play with effects').click()
  await expect(page.getByText(/Sound effects are unavailable/)).toBeVisible()
  await expect(page.locator('.memory-scene')).toHaveAttribute('src', /^blob:/)
})

test('Nature writing hides the model, checks target use and leaves no draft', async ({ page }) => {
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  await graduateFamily(page, true)
  await button(page, 'Nature · Write a story').click()
  const start = button(page, 'Hide the example and write')
  await button(page, 'Bread').click()
  await expect(start).toBeDisabled()
  await button(page, 'Fish').click()
  await start.click()
  await expect(page.getByText('An extra plate')).toHaveCount(0)
  await expect(page.getByText('Who else comes for breakfast?')).toBeVisible()
  const input = page.getByRole('textbox')
  await input.fill('We eat together.')
  await button(page, 'Check').click()
  await expect(page.getByText('Still missing — family')).toBeVisible()
  await input.fill('My family eats together.')
  await button(page, 'Check').click()
  await expect(page.getByText('An extra plate')).toBeVisible()
  await page.reload()
  await button(page, 'Fish').click()
  await start.click()
  await expect(input).toHaveValue('')
})

test('deliberately requires intent and context before practice, even after re-entry', async ({ page }) => {
  test.setTimeout(60000)
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('/#/settings')
  await button(page, 'Nature').click()
  await expect(button(page, 'Nature')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/session/learn?word=deliberately&n=1')
  // The scene comes first, without the word or its meaning.
  await expect(page.getByText('Neither replied. What is the difference between them?')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'deliberately' })).toHaveCount(0)
  await button(page, 'Show the word').click()
  await expect(page.getByRole('heading', { name: 'deliberately' })).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await button(page, 'Spot the difference').click()
  await button(page, 'She turned off the light so as not to spoil the surprise.').click()
  await expect(button(page, 'Check')).toBeDisabled()
  await button(page, 'Her elbow hit the glass and it fell.').click()
  await button(page, 'Check').click()
  await expect(page.getByText(/Look at the intention, not the result/)).toBeVisible()
  await expect(button(page, 'Build the sentence')).toHaveCount(0)
  await button(page, 'Her elbow hit the glass and it fell.').click()
  await button(page, 'He played slowly to tire his opponent.').click()
  await button(page, 'Check').click()
  await button(page, 'Build the sentence').click()
  const place = async (...pieces: string[]) => { for (const piece of pieces) await button(page, piece).click() }
  await place('message', 'he', 'deliberately', 'ignored')
  await expect(button(page, 'Check')).toBeDisabled()
  // No verdict per tap. Only the finished sentence is checked.
  await expect(page.getByText(/The example has a different order/)).toHaveCount(0)
  await place('my')
  await button(page, 'Check').click()
  await expect(page.getByText(/The example has a different order/)).toBeVisible()
  await expect(button(page, 'Continue practice')).toHaveCount(0)
  await place('he', 'deliberately', 'my', 'ignored', 'message')
  await button(page, 'Check').click()
  await expect(page.getByText(/The first 2 pieces match/)).toBeVisible()
  // A placed piece can be taken back, and a different grammatical order is accepted.
  await place('deliberately', 'ignored', 'my', 'message', 'deliberately')
  await button(page, 'Check').click()
  await expect(page.getByText(/That order works too/)).toBeVisible()
  await button(page, 'Continue practice').click()
  await expect(page.getByText('With letters · 1/8')).toBeVisible()
  await expect(page.getByText('d · l · · · r · t · · y')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Spot the difference')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('an opened word keeps its stage while another word is unfinished, and a synonym is not an error', async ({ page }) => {
  await page.goto('/#/session/learn?word=family&n=1')
  await buildExample(page)
  await expect(page.getByText('· 1/6')).toBeVisible()
  // Put the opened word at typed recall, behind an older unfinished word.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('lexora')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('wordStates', 'readwrite')
      const store = tx.objectStore('wordStates')
      const all = store.getAll()
      all.onsuccess = () => {
        const s = all.result.find((x: { wordId: string }) => x.wordId === 'family')
        store.put({ ...s, wordId: 'reluctant', stage: 4 })
      }
      tx.oncomplete = () => { open.result.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  }))
  await page.goto('/#/session/learn?word=reluctant&n=1')
  await button(page, 'Spot the difference').click()
  await button(page, 'Invited, but not keen to go.').click()
  await button(page, 'Build the sentence').click()
  for (const piece of ['she', 'was', 'reluctant', 'to', 'accept', 'the', 'offer']) await button(page, piece).click()
  await button(page, 'Check').click()
  await button(page, 'Continue practice').click()
  await expect(page.getByText('· 4/6')).toBeVisible()
  await page.getByRole('textbox').fill('unwilling')
  await button(page, 'Check').click()
  await expect(page.getByText(/“unwilling” has a similar meaning/)).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue('')
  await expect(button(page, 'Continue')).toHaveCount(0)
  await page.getByRole('textbox').fill('reluctant')
  await button(page, 'Check').click()
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
})

test('a trial word is taught by scale, written unaided and used in an unseen sentence', async ({ page }) => {
  test.setTimeout(60000)
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('/#/learn')
  await expect(page.getByText('0/20 words learned')).toBeVisible()
  await button(page, 'Learn trial words').click()
  await expect(page).toHaveURL(/trial=1/)
  await expect(page.getByText('Does she want to go? How can you tell?')).toBeVisible()
  await page.goto('/#/session/learn?word=reluctant&n=1')
  await button(page, 'Show the word').click()
  await button(page, 'Spot the difference').click()
  const scale = page.getByRole('slider', { name: 'Attitude' })
  await button(page, 'Check').click()
  await expect(page.getByText(/Reluctant sits between them/)).toBeVisible()
  await scale.press('ArrowLeft')
  await expect(page.locator('.memory-scene')).toHaveAttribute('src', /reluctant\.svg$/)
  await button(page, 'Check').click()
  await button(page, 'Build the sentence').click()
  for (const piece of ['she', 'was', 'reluctant', 'to', 'accept', 'the', 'offer']) await button(page, piece).click()
  await button(page, 'Check').click()
  await button(page, 'Continue practice').click()
  const write = async (stage: string, answer = 'reluctant') => {
    await expect(page.getByText(stage)).toBeVisible()
    await page.getByRole('textbox').fill(answer)
    await button(page, 'Check').click()
    await expect(page.getByText('Correct', { exact: true })).toBeVisible()
    await button(page, 'Continue').click()
  }
  const choose = async (stage: string, answer: string) => {
    await expect(page.getByText(stage)).toBeVisible()
    await page.getByRole('group').getByText(answer, { exact: true }).click()
    await button(page, 'Continue').click()
  }
  await write('With letters · 1/6')
  await choose('Understand · 2/6', "She didn't really want to accept it")
  await choose('Hear · 3/6', 'reluctant')
  await expect(page.getByText('r · l · · t · · t')).toHaveCount(0)
  await expect(button(page, 'Hint')).toHaveCount(0)
  await write('Recall · 4/6')
  await expect(page.getByText(/Arda hates the dentist/)).toBeVisible()
  await expect(page.getByText('isteksiz, gönülsüz')).toHaveCount(0)
  await write('New context · 5/6')
  await expect(page.getByText(/The boss asked her to work late/)).toBeVisible()
  await write('Situation · 6/6')
  await expect(page.getByText('1 words entered spaced repetition')).toBeVisible()
  await page.goto('/#/progress')
  const card = page.getByRole('region', { name: 'Teaching trial' })
  await expect(card.getByText('1/10 words learned')).toBeVisible()
  await expect(card.getByText('Not tested yet')).toHaveCount(6)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('recorded voices download once, play offline and follow the accent', async ({ page, context }) => {
  // About 2,900 files are fetched and stored first.
  test.setTimeout(90_000)
  await context.unroute('**/audio/**')
  await page.addInitScript(() => {
    const speak = speechSynthesis.speak.bind(speechSynthesis)
    speechSynthesis.speak = u => { document.title = 'device ' + u.text; speak(u) }
    // Report what really finished in the browser's own player.
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('ended', () => {
        if (this.src.startsWith('blob:')) document.title = 'recording ' + this.duration.toFixed(1)
      }, { once: true })
      return play.call(this)
    }
  })
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.getByText("Today's plan").first().waitFor()
  await page.goto('/#/settings')
  await button(page, 'Download').click()
  await expect(page.getByText(/^(\d+) of \1 recordings are stored/)).toBeVisible({ timeout: 45000 })
  await expect(button(page, 'Download')).toHaveCount(0)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Settings' }).first().waitFor()
  await page.goto('/#/words/dungeon')
  await button(page, 'Listen').first().click()
  await expect(page).toHaveTitle(/^recording [01]\.\d$/)

  // The other accent is not stored yet: offline it falls back to the device voice instead of staying silent.
  await page.goto('/#/settings')
  await button(page, 'American').click()
  await expect(page.getByText(/^0 of \d+ recordings are stored/)).toBeVisible()
  await page.goto('/#/words/dungeon')
  await button(page, 'Listen').first().click()
  await expect(page).toHaveTitle('device dungeon')
  await context.setOffline(false)
  await page.goto('/#/words/family')
  await button(page, 'Listen').first().click()
  await expect(page).toHaveTitle(/^recording [01]\.\d$/)
})

test('Today asks for a backup, records it and lets the learner postpone it', async ({ page }) => {
  // Twelve words learned three weeks ago.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('lexora')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction(['profiles', 'wordStates'], 'readwrite')
      const at = Date.now() - 21 * 86400000
      const channel = { n: 0, correct: 0, ema: 0, lastAt: null }
      tx.objectStore('profiles').getAll().onsuccess = event => {
        const profileId = (event.target as IDBRequest<{ id: string }[]>).result[0]!.id
        for (let i = 0; i < 12; i++) tx.objectStore('wordStates').put({
          profileId, wordId: 'old-' + i, status: 'review', stage: 7, due: Date.now() + 86400000, favorite: false, introducedAt: at, updatedAt: at,
          card: { due: Date.now() + 86400000, stability: 20, difficulty: 5, elapsed_days: 0, scheduled_days: 20, learning_steps: 0, reps: 3, lapses: 0, state: 2, last_review: at },
          dna: { recognition: channel, recall: channel, listening: channel, usage: channel },
        })
      }
      tx.oncomplete = () => { open.result.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  }))
  await page.reload()
  const card = page.getByRole('region', { name: 'Time for a backup' })
  await expect(card).toContainText('You have no backup yet.')
  await button(page, 'Remind me in a week').click()
  await expect(card).toHaveCount(0)
  await page.clock.setFixedTime(new Date(Date.now() + 8 * 86400000))
  await page.reload()
  const download = page.waitForEvent('download')
  await button(page, 'Back up now').click()
  expect((await download).suggestedFilename()).toMatch(/^lexora-backup-.+\.json$/)
  await expect(card).toHaveCount(0)
  await page.goto('/#/settings')
  await expect(page.getByText(/^Last backup on this device: /)).toBeVisible()
})

test('settings open over a lesson and return to the same step', async ({ page }) => {
  await page.goto('/#/session/learn?word=family&n=1')
  await buildExample(page)
  const pick = (answer: string) => page.getByRole('group').getByText(answer, { exact: true }).click()
  for (const answer of ['aile', 'In a small town near the sea', 'family']) {
    await pick(answer)
    await button(page, 'Continue').click()
  }
  await page.getByRole('textbox').fill('fam')
  const count = await page.locator('.session-count').innerText()

  await button(page, 'Settings').click()
  const settings = page.getByRole('dialog')
  await expect(settings.getByText(/Your lesson is waiting/)).toBeVisible()
  await expect(settings.getByRole('button', { name: /Reset|Delete|Switch profile|Check for updates/ })).toHaveCount(0)
  await settings.getByRole('button', { name: 'Nature', exact: true }).click()
  await settings.getByRole('button', { name: 'Dark', exact: true }).click()
  await settings.getByRole('button', { name: 'Türkçe', exact: true }).click()
  await page.getByRole('dialog', { name: 'Ayarlar' }).getByRole('button', { name: 'Kapat', exact: true }).click()

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.session-count')).toHaveText(count)
  await expect(page.getByRole('textbox')).toHaveValue('fam')
  await page.getByRole('textbox').fill('family')
  await button(page, 'Kontrol et').click()
  await expect(page.getByText('Doğru', { exact: true })).toBeVisible()
  await button(page, 'Devam et').click()
  await expect(page.getByText('· 5/6')).toBeVisible()
})

test('settings are one tap away on every main screen and keep it open', async ({ page }) => {
  for (const path of ['', 'learn', 'lasting', 'practice', 'practice/stories', 'progress', 'words', 'words/family']) {
    await page.goto('/#/' + path)
    await button(page, 'Settings').click()
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await expect(settings.getByRole('button', { name: 'Reset learning data' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(settings).toHaveCount(0)
    expect(new URL(page.url()).hash).toBe('#/' + path)
  }
  // Messages must be readable above the panel, and leaving the profile closes it.
  await button(page, 'Settings').click()
  await button(page, 'Reset level').click()
  await page.getByRole('dialog', { name: 'Reset level' }).getByRole('button', { name: 'Reset level' }).click()
  await expect(page.getByRole('dialog').locator('.toast', { hasText: 'Level reset.' })).toBeVisible()
  await button(page, 'Switch profile').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Add profile')).toBeVisible()
})

test('a story shows meanings in place and asks its words from memory on a later day', async ({ page }) => {
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('lexora')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('wordStates', 'readwrite')
      const profileId = localStorage.getItem('lexora.activeProfile')!
      const channel = { n: 0, correct: 0, ema: 0, lastAt: null }
      const at = Date.now()
      for (const wordId of ['lend', 'heavy']) tx.objectStore('wordStates').put({
        profileId, wordId, status: 'learning', stage: 3, card: null, due: 9e15, favorite: false, introducedAt: at, updatedAt: at,
        dna: { recognition: channel, recall: channel, listening: channel, usage: channel },
      })
      tx.oncomplete = () => { open.result.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  }))
  await page.goto('/#/practice/stories')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'With your words' })).toBeVisible()
  await page.getByRole('link', { name: /The Travelling Umbrella/ }).click()
  await button(page, 'lend').click()
  await expect(page.getByText('ödünç vermek')).toBeVisible()
  await expect(page).toHaveURL(/s-bank-umbrella$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await button(page, 'Check your understanding').click()
  for (const answer of ['She lived near the bus stop', "It was Zeynep's old one", 'Almost a year']) {
    await page.locator('.options .option', { hasText: answer }).click()
    await button(page, 'Continue').click()
  }
  await expect(button(page, 'Write your words from memory (2)')).toBeVisible()

  await page.clock.setFixedTime(new Date(Date.now() + 86400000))
  await page.goto('/#/')
  await page.reload()
  await page.getByRole('link', { name: /The Travelling Umbrella/ }).click()
  // The text stays hidden until the words are written or the learner asks for it.
  await expect(page.getByRole('heading', { name: 'What do you still remember?' })).toBeVisible()
  await expect(page.locator('.story-text')).toHaveCount(0)
  await button(page, 'Write your words from memory (2)').click()
  for (let i = 0; i < 2; i++) {
    await expect(page.getByText(`From memory · ${i + 1}/2`)).toBeVisible()
    const prompt = await page.locator('.q-prompt').innerText()
    await page.getByRole('textbox').fill(prompt.includes('I can _____ you mine') ? 'lend' : 'wrong')
    await button(page, 'Check').click()
    await button(page, 'Continue').click()
  }
  await expect(page.getByText('1 of 2 words written without help')).toBeVisible()
  await expect(page.getByRole('link', { name: 'heavy' })).toBeVisible()
  await button(page, 'Show the text').click()
  await expect(page.locator('.story-text')).toBeVisible()
  await page.goto('/#/practice/stories')
  await page.getByRole('link', { name: /The Travelling Umbrella/ }).waitFor()
  await expect(page.getByRole('heading', { name: 'Time to remember' })).toHaveCount(0)
})

test('reading offers new passages in the next session and keeps English titles in the Turkish interface', async ({ page }) => {
  await page.goto('/#/settings')
  await page.getByText('Türkçe', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ayarlar' })).toBeVisible()
  const passage = page.locator('.q-context-passage')
  const read: string[] = []
  for (let session = 0; session < 2; session++) {
    await page.goto('/#/session/quiz?preset=skill&skill=reading')
    for (let i = 0; i < 4; i++) {
      await expect(page.getByText(i + '/4', { exact: true })).toBeVisible()
      // "in" must become IN, not İN.
      const title = await passage.locator('.eyebrow').innerText()
      expect(title).not.toContain('İ')
      if (i % 2 === 0) {
        expect(read).not.toContain(title)
        read.push(title)
      }
      await button(page, 'Bilmiyorum').click()
      await button(page, 'Devam et').click()
    }
    await page.goto('/#/')
  }
  expect(read).toHaveLength(4)
})

test('the Lasting tab teaches chosen words, asks until recalled and returns on a later day', async ({ page }) => {
  await page.goto('/#/lasting')
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(3)
  for (let i = 0; i < 3; i++) await page.getByRole('checkbox', { checked: true }).first().click()
  // Words of the teaching trial cannot be moved to another method.
  await page.getByRole('searchbox').fill('reluctant')
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  for (const word of ['family', 'kitchen']) {
    await page.getByRole('searchbox').fill(word)
    await page.getByRole('checkbox', { name: new RegExp('^' + word) }).check()
  }
  await button(page, 'Start with 2 words').click()
  for (let i = 0; i < 2; i++) {
    const word = (await page.locator('.present-word').textContent())!
    await page.getByLabel('What does this word remind you of?').fill('link for ' + word)
    await button(page, "I'm ready").click()
    await expect(page.locator('.present-word', { hasText: word })).toHaveCount(0)
  }
  const write = async (wrong: boolean) => {
    const word = await page.locator('.q-prompt').textContent() === 'aile' ? 'family' : 'kitchen'
    await page.locator('.typed input').fill(wrong ? 'zzz' : word)
    await button(page, 'Check').click()
    await expect(page.locator('.feedback')).toContainText('Your link: link for ' + word)
    await button(page, 'Continue').click()
  }
  await write(true)
  await write(false)
  await write(false)
  await expect(page.getByText('At the first try · 1/2')).toBeVisible()
  await page.locator('.btn-primary').click()
  await expect(page.getByText('No words are waiting today.')).toBeVisible()
  await expect(page.getByText(/1\/4 days/)).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await page.clock.setFixedTime(new Date(Date.now() + 86400000))
  await page.goto('/#/')
  await page.reload()
  await page.getByRole('link', { name: 'Lasting learning · 2 words' }).click()
  await button(page, 'Start with 2 words').first().click()
  await write(false)
  await write(false)
  await page.locator('.btn-primary').click()
  await expect(page.getByText(/2\/4 days/)).toHaveCount(2)
  await expect(page.getByText('Not enough data yet · 2/10 answers')).toBeVisible()
})

test('a seven-day set asks the same three words every day and moves on after the seventh', async ({ page }) => {
  test.setTimeout(60_000)
  page.setDefaultTimeout(8_000)
  const pack = (file: string) => JSON.parse(readFileSync(`content/packs/${file}.json`, 'utf8'))
  const set = pack('weeks-core').sets.find((s: { id: string }) => s.id === 'w-little-key')
  const words: { word: string; tr: string; examples: string[] }[] = pack('vocab-a1').items.filter((w: { id: string }) => set.words.includes(w.id))
  const plain = (s: string) => s.replace(/[{}]/g, '')
  const sentences: string[] = set.days.flatMap((d: { text: string }) => plain(d.text).split(/(?<=[.!?])\s+/))
  const known = new Map<string, string>()
  await page.getByRole('link', { name: /3 words, 7 days/ }).click()
  await button(page, 'Start: key, garden, dark').click()
  const start = Date.now()
  for (let day = 1; day <= 7; day++) {
    if (day > 1) {
      await page.clock.setFixedTime(new Date(start + (day - 1) * 86400000))
      await page.goto('/#/')
      await page.reload()
      await page.getByRole('link', { name: new RegExp(`3 words, 7 days.*Day ${day}`) }).click()
      await button(page, `Start day ${day}`).click()
    }
    const summary = page.getByRole('heading', { name: day === 7 ? 'Set completed' : `Day ${day} is done` })
    const tag = page.locator('.stage-tag')
    let missed = day !== 2
    for (let i = 0; i < 40; i++) {
      await expect(summary.or(tag)).toBeVisible()
      if (await summary.isVisible()) break
      if (/Meet/.test(await tag.innerText())) {
        const word = await page.locator('.present-word').innerText()
        await button(page, 'Continue').click()
        await expect(page.locator('.present-word', { hasText: word })).toHaveCount(0)
        continue
      }
      const read = button(page, 'Check your understanding')
      if (await read.isVisible()) {
        await expect(page.locator('.story-word')).toHaveCount(3)
        await read.click()
        await page.getByRole('group').getByText(set.days[day - 1].question.options[0], { exact: true }).click()
      } else if (await page.locator('.typed input').isVisible()) {
        const prompt = await page.locator('.q-prompt').innerText()
        const [before, after] = prompt.split('_____')
        const sentence = after === undefined ? '' : sentences.find(s => s.startsWith(before!) && s.endsWith(after))!
        const answer = after === undefined ? words.find(w => w.tr === prompt)!.word : sentence.slice(before!.length, sentence.length - after.length)
        await page.locator('.typed input').fill(missed ? answer : 'zzz')
        await button(page, 'Check').click()
        missed = true
      } else if (await page.locator('.token').first().isVisible()) {
        const tokens = await page.locator('.token').allInnerTexts()
        const sentence = words.flatMap(w => w.examples.map(plain)).find(e => e.split(' ').sort().join() === [...tokens].sort().join())!
        for (const word of sentence.split(' ')) await page.locator('.tokens:not(.tokens-answer) .token').getByText(word, { exact: true }).first().click()
        await button(page, 'Check').click()
      } else {
        // A wrong choice shows the answer and comes back later in the session.
        const key = (await page.locator('.q-instruction, .q-context, .q-prompt').allInnerTexts()).join('|')
        const answer = known.get(key)
        const options = page.locator('.option .grow')
        await (answer ? options.getByText(answer, { exact: true }) : options.first()).click()
        known.set(key, await page.locator('.option.correct .grow').innerText())
      }
      await button(page, 'Continue').click()
      await expect(page.locator('.feedback')).toHaveCount(0)
    }
    await expect(summary).toBeVisible()
    await expect(page.getByText(`At the first try · ${day === 2 ? 2 : 3}/3`)).toBeVisible()
    await page.locator('.btn-primary').click()
    if (day === 1) {
      await expect(page.getByText('The next day opens tomorrow.')).toBeVisible()
      await expect(button(page, 'Start day 2')).toHaveCount(0)
    }
  }
  await expect(page.getByText('At the first try on later days 17/18')).toBeVisible()
  await expect(button(page, 'Start: key, garden, dark')).toHaveCount(0)
  await expect(button(page, 'Start: neighbour, message, strange').or(button(page, 'Start: message, neighbour, strange'))).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
