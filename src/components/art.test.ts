import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { content } from '../content'

const files = ['art', 'covers'].flatMap(folder => readdirSync(`public/${folder}`).map(name => `public/${folder}/${name}`))

test('every story and dialogue has a cover, and no cover is left over', () => {
  const ids = [...content.stories, ...content.scenarios].map(x => x.id)
  expect(ids.filter(id => !existsSync(`public/covers/${id}.svg`))).toEqual([])
  expect(readdirSync('public/covers').map(x => x.replace('.svg', '')).filter(id => !ids.includes(id))).toEqual([])
})

test('every picture named in the code exists', () => {
  const source = readFileSync('src/components/art.tsx', 'utf8').split('/**')[1]!
  const names = [...source.matchAll(/'([a-z]+)'/g)].map(m => m[1]!)
  expect(names.sort()).toEqual(readdirSync('public/art').map(x => x.replace('.svg', '')).sort())
})

test('pictures are still, self-contained and hold no text', () => {
  for (const file of files) {
    const svg = readFileSync(file, 'utf8')
    expect(svg.includes('viewBox="0 0 600 240"'), file).toBe(true)
    expect(/<text|<script|<image|href=|@keyframes|undefined|NaN/.test(svg), file).toBe(false)
    expect(svg.length, file).toBeLessThan(14_000)
  }
})
