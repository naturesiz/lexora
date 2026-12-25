import { content } from './index'
import { parsePack } from './parsePack'

const word = {
  id: 'late', word: 'late', pos: 'adjective', level: 'A1', categories: ['daily'],
  tr: 'geç', definition: 'after the expected time', examples: ['The {late} train came at nine.'],
}
const pack = (item: object) => ({ id: 'p', kind: 'vocabulary', title: 'P', version: 1, license: 'CC BY 4.0', items: [item] })

it('fills in the lists a word leaves out', () => {
  expect(parsePack('p.json', pack(word))).toMatchObject({ items: [{ synonyms: [], antonyms: [], family: [], collocations: [] }] })
})

it('stops the build at an invalid word and names the file and field', () => {
  expect(() => parsePack('p.json', pack({ ...word, examples: ['No target here.'] }))).toThrow(/p\.json: items\.0\.examples\.0/)
})

it('hands the app packs that are already complete', () => {
  for (const p of content.packs) expect(parsePack(p.id, p)).toEqual(p)
})
