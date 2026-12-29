// Lists every text that needs a recording, writes the index the app reads and removes recordings
// that no text uses any more. Prints the list as JSON for make-audio.py. Needs Node 22.18 or later.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { audioKey, spokenTexts } from '../../src/content/spoken.ts'

const root = new URL('../../', import.meta.url)
const packs = readdirSync(new URL('content/packs/', root)).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(new URL('content/packs/' + f, root), 'utf8')))
const of = (kind, list) => packs.filter(p => p.kind === kind).flatMap(p => p[list])
const words = of('vocabulary', 'items')
const single = new Set(words.map(w => w.word))
const list = spokenTexts({
  words, listening: of('listening', 'items'), stories: of('stories', 'stories'), scenarios: of('scenarios', 'scenarios'),
  weeks: of('weeks', 'sets'),
}).map(text => ({ key: audioKey(text), text, word: single.has(text) }))

const keys = new Set(list.map(x => x.key))
if (keys.size !== list.length) throw new Error('Two texts share one key')
writeFileSync(new URL('src/content/audioIndex.json', root), JSON.stringify([...keys].sort()) + '\n')

for (const voice of ['emma', 'bella']) {
  const dir = new URL(`public/audio/${voice}/`, root)
  if (!existsSync(dir)) continue
  for (const file of readdirSync(dir)) if (!keys.has(file.replace('.mp3', ''))) rmSync(new URL(file, dir))
}
console.log(JSON.stringify(list))
