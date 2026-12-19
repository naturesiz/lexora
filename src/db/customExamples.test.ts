import { __setDb, db, LexoraDB } from './db'
import { wordsToJson } from '../features/words/wordExport'
import { expect, it } from 'vitest'
import { content } from '../content'
import { cloze, listeningSentence } from '../engine/questions/generate'
import { customToWord, markExample } from './repo'
import { parseCsv, toCsv } from '../lib/csv'

const tea = {
  id: 'u-test', word: 'tea', tr: 'çay', profileId: 'test', pos: 'noun', level: 'A1' as const,
  definition: '', examples: [], categories: [], synonyms: [], antonyms: [], createdAt: 1, updatedAt: 1,
}

it('does not invent a cloze or a listening sentence for a missing or unrelated example', () => {
  const ctx = { pool: content.words, lang: 'en' as const }
  for (const examples of [[], ['Coffee is hot.'], ['The teacher smiled.'], ['I like {coffee}.'], ['{tea}'], ['{tea}cher'], ['TEA!'], ['I like {tea} and {coffee}.']]) {
    const input = { ...tea, examples }
    const word = customToWord(input)
    expect(word.examples).toEqual([])
    expect(cloze(word, ctx)).toBeNull()
    expect(listeningSentence(word, ctx)).toBeNull()
    expect(input.examples).toEqual(examples)
  }
})

it('marks whole target forms and multi-word expressions', () => {
  expect(markExample('Tea is hot.', 'tea')).toBe('{Tea} is hot.')
  expect(markExample('He walked home.', 'walk')).toBe('He {walked} home.')
  expect(markExample('Please turn off the lamp.', 'turn off')).toBe('Please {turn off} the lamp.')
  expect(markExample('I am {studying} English.', 'study')).toBe('I am {studying} English.')
})

it('retains all checked pack examples when making a personal copy', () => {
  for (const w of content.words) {
    const copy = customToWord({ ...tea, word: w.word, examples: w.examples }, w)
    expect(copy.examples, w.id).toEqual(w.examples)
  }
})

it('quotes spreadsheet-like text cells without changing numeric data or normal text', () => {
  const cells = ['=note', ' +text', '-label', '@name', 'a,b', 'Türkçe', 'one\rtwo', -3]
  expect(parseCsv(toCsv([['col','b','c','d','e','f','g','h'], cells]))[1])
    .toEqual(["'=note", "' +text", "'-label", "'@name", 'a,b', 'Türkçe', 'one\rtwo', '-3'])
})

it('exports the original example only for the owning profile', async () => {
  __setDb(new LexoraDB('original-examples'))
  try {
    const input = { ...tea, examples: ['Coffee is hot.'] }
    await db.customWords.add(input)
    const list = [customToWord(input)]
    expect(JSON.parse(await wordsToJson(tea.profileId, list))[0].examples).toEqual(input.examples)
    expect(JSON.parse(await wordsToJson('other', list))[0].examples).toEqual([])
  } finally {
    await db.delete()
  }
})
