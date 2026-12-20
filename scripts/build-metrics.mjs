import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const assets = readdirSync('dist/assets')
const entry = readFileSync('dist/index.html', 'utf8').match(/src="[^"]*assets\/(index-[^"]+\.js)"/)?.[1]
if (!entry) throw Error('Missing entry script')
const js = readFileSync('dist/assets/' + entry)
const sw = readFileSync('dist/sw.js', 'utf8')
const cached = new Set([...sw.matchAll(/\{url:"([^"]+)",revision:/g)].map(m => m[1]))
for (const file of assets.filter(name => name.endsWith('.js'))) {
  if (!cached.has('assets/' + file)) throw Error('Missing offline script: ' + file)
}
const bytes = [...cached].reduce((sum, file) => sum + statSync('dist/' + file).size, 0)
console.log({ entry, bytes: js.length, gzipBytes: gzipSync(js).length, precacheFiles: cached.size, precacheBytes: bytes })
