import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import { addCustomWord, addCustomWords, createProfile } from './repo'
import * as ids from '../lib/id'
import { readWordRows } from '../features/words/wordImport'

beforeEach(async () => {
  __setDb(new LexoraDB('word-batch'))
  await db.open()
})
afterEach(async () => { vi.restoreAllMocks(); await db.delete() })

const csv = 'word,tr\ncat,kedi\ndog,köpek'
it('rolls back earlier inserts if a later insert fails and leaves existing words alone', async () => {
  const p = await createProfile('Ada', '#111')
  const { words } = readWordRows(csv)
  const existing = await addCustomWord(p.id, words[0]!)
  vi.spyOn(ids, 'uid').mockReturnValueOnce('unique').mockReturnValueOnce(existing.id.slice(2))
  await expect(addCustomWords(p.id, words)).rejects.toThrow()
  expect(await db.customWords.where('profileId').equals(p.id).toArray()).toEqual([existing])
})

it('imports the valid subset into only the selected profile and reports rejected rows', async () => {
  const p = await createProfile('Ada', '#111')
  const b = await createProfile('Bora', '#222')
  const { words, rejected } = readWordRows(csv + '\nbird,')
  expect(rejected).toBe(1)
  await addCustomWords(p.id, words)
  expect(await db.customWords.where('profileId').equals(p.id).count()).toBe(2)
  expect(await db.customWords.where('profileId').equals(b.id).count()).toBe(0)
})

it('distinguishes unusable rows from valid JSON objects and malformed files', () => {
  const result = readWordRows('[null, {"word":"cat","tr":"kedi"}, {"word":"dog","tr":{}}]')
  expect(result.words).toHaveLength(1)
  expect(result.rejected).toBe(2)
  expect(() => readWordRows('[broken')).toThrow()
  expect(() => readWordRows('{"app":"lexora"}')).toThrow()
})

it('explains each rejected data record with its one-based index, excluding the CSV header', () => {
  expect(readWordRows('word,tr\ncat,kedi\ndog,\n,balık\n' + 'a'.repeat(61) + ',x').issues).toEqual([
    { record: 2, reason: 'meaning' }, { record: 3, reason: 'word' }, { record: 4, reason: 'length' },
  ])
  expect(readWordRows('[null,{"word":"dog","tr":{}}]').issues).toEqual([
    { record: 1, reason: 'format' }, { record: 2, reason: 'meaning' },
  ])
})
