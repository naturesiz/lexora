import { buildExample } from './guided.js'
import { expect, test, type Page } from '@playwright/test'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { once } from 'node:events'

const next = process.env.LEXORA_NEXT_DIST!
const build = process.env.LEXORA_NEXT_BUILD!

// Serve two independent production builds at one origin under a Pages-style path.
async function versions(splitMetadata = false) {
  const files = [resolve('dist'), next].map(dir => new Set(readdirSync(dir, { recursive: true, encoding: 'utf8' })))
  let current = 0
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const name = path.slice('/lexora/'.length) || 'index.html'
    if (!path.startsWith('/lexora/') || !files[current]?.has(name) || name === 'assets') {
      res.writeHead(404).end()
      return
    }
    const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png' }
    res.setHeader('Content-Type', types[name.split('.').pop()!] ?? 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    // A rollout can change the imported version script after the old sw.js was fetched.
    const newer = current || (splitMetadata && name === 'worker-version.js')
    res.end(readFileSync(join(newer ? next : 'dist', name)))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('No port')
  return {
    url: `http://127.0.0.1:${address.port}/lexora/`,
    async checkPrecache(page: Page) {
      const expected = [...files[current]!].filter(path =>
        /\.(js|css|html|svg|png|woff2|json)$/.test(path) && !/^(sw|workbox-[^/]+)\.js$/.test(path))
      const paths = await page.evaluate(async () => {
        const keys = await caches.keys()
        const entries = await Promise.all(keys.map(async key => (await caches.open(key)).keys()))
        return entries.flat().map(request => new URL(request.url).pathname)
      })
      expect(expected.some(path => path.startsWith('assets/') && path.endsWith('.js'))).toBe(true)
      expect(expected.filter(path => !paths.includes('/lexora/' + path))).toEqual([])
    },
    publish() { current = 1 },
    close() { server.close(); server.closeAllConnections() },
  }
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const script = (page: Page) => page.locator('script[type=module]').getAttribute('src')

for (const returning of [false, true]) {
  test(`accept a new build and reopen offline on ${returning ? 'return' : 'first visit'}`, async ({ page, context }) => {
    test.setTimeout(60000)
    const site = await versions()
    const errors: string[] = []
    context.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    context.on('weberror', e => errors.push(e.error().message))
    try {
      await page.goto(site.url)
      await page.getByText('Add profile').click()
      await page.getByRole('textbox').fill('Mira')
      await button(page, 'Create profile').click()
      await button(page, 'Skip for now').click()
      await expect(page.getByRole('heading', { name: /, Mira$/ })).toBeVisible()
      await page.evaluate(async () => { await navigator.serviceWorker.ready })
      await site.checkPrecache(page)
      if (returning) await page.reload()
      await expect(page.getByRole('heading', { name: /, Mira$/ })).toBeVisible()
      expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(returning)
      const original = await script(page)
      const lesson = returning ? await context.newPage() : undefined
      if (lesson) {
        await lesson.goto(site.url + '#/session/learn?word=family&n=1')
        await buildExample(lesson)
        await expect(lesson.getByRole('group').getByText('aile', { exact: true })).toBeVisible()
      }
      if (returning) {
        await page.goto(site.url + '#/settings')
        await button(page, 'Check for updates').click()
        await expect(page.getByText('You are up to date.')).toBeVisible()
        await page.evaluate(() => {
          const update = ServiceWorkerRegistration.prototype.update
          ServiceWorkerRegistration.prototype.update = function () {
            ServiceWorkerRegistration.prototype.update = update
            return Promise.reject(new Error('Simulated update check failure'))
          }
        })
        await button(page, 'Check for updates').click()
        await expect(page.getByText('Update check failed. Try again.')).toBeVisible()
        await context.setOffline(true)
        await button(page, 'Check for updates').click()
        await expect(page.getByText('Offline. Connect to check for updates.')).toBeVisible()
        await context.setOffline(false)
      }
      site.publish()
      if (returning) {
        await button(page, 'Check for updates').click()
        await expect(page.getByText(new RegExp('Available.*' + build))).toBeVisible()
      } else {
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      }
      if (lesson) await expect(button(lesson, 'Update')).toHaveCount(0)
      await button(page, 'Update').click({ timeout: 10000 })
      await page.waitForFunction(old => {
        const src = document.querySelector('script[type=module]')?.getAttribute('src')
        return !!src && src !== old
      }, original, { timeout: 10000 })
      await page.goto(site.url + '#/settings')
      await expect(page.getByText(new RegExp(build)).first()).toBeVisible()
      await site.checkPrecache(page)
      if (lesson) {
        expect(await script(lesson)).toBe(original)
        await lesson.getByRole('group').getByText('aile', { exact: true }).click()
        await expect(lesson.getByText('Correct', { exact: true })).toBeVisible()
        await lesson.close()
      }
      await context.setOffline(true)
      await page.reload()
      await expect(page.getByText(new RegExp(build)).first()).toBeVisible()
      await expect(page.getByText(/Last successful check/)).toBeVisible()
      await page.goto(site.url + '#/')
      await expect(page.getByRole('heading', { name: /, Mira$/ })).toBeVisible()
      expect(errors).toEqual([])
    } finally { site.close() }
  })
}

test('worker reports its own build when version metadata changes during installation', async ({ page, context }) => {
  const site = await versions(true)
  const errors: string[] = []
  context.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  context.on('weberror', e => errors.push(e.error().message))
  try {
    await page.goto(site.url)
    const version = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const channel = new MessageChannel()
      return new Promise<string>(resolve => {
        channel.port1.onmessage = event => {
          channel.port1.close()
          resolve(event.data)
        }
        registration.active!.postMessage('LEXORA_VERSION', [channel.port2])
      })
    })
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
    const sha = process.env.GITHUB_SHA?.slice(0, 7)
    expect(version).toBe(sha ? pkg.version + ' · ' + sha : pkg.version)
    expect(errors).toEqual([])
  } finally { site.close() }
})
