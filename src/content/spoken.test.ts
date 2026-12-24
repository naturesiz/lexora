import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { content } from '.'
import index from './audioIndex.json'
import { audioKey, spokenTexts } from './spoken'
import { RECORDED_VOICE } from '../lib/recordings'

const texts = spokenTexts(content)

it('gives every built-in text its own recording key', () => {
  expect(new Set(texts.map(audioKey)).size).toBe(texts.length)
  expect(audioKey('She was  {reluctant} to go.')).toBe(audioKey('She was reluctant to go.'))
  expect(audioKey('She was reluctant to go!')).not.toBe(audioKey('She was reluctant to go.'))
})

// Opens every recording, so the time grows with the bank.
it('ships a playable recording in both accents for every text and nothing else', { timeout: 30_000 }, () => {
  const expected = texts.map(audioKey).sort()
  // After changing content run scripts/audio/texts.mjs and make-audio.py.
  expect(index).toEqual(expected)
  for (const { id } of Object.values(RECORDED_VOICE)) {
    const dir = `public/audio/${id}/`
    expect(existsSync(dir)).toBe(true)
    expect(readdirSync(dir).sort()).toEqual(expected.map(key => key + '.mp3').sort())
    for (const key of expected) {
      expect(statSync(dir + key + '.mp3').size).toBeGreaterThan(1500)
      const [a = 0, b = 0, c = 0] = readFileSync(dir + key + '.mp3')
      expect(String.fromCharCode(a, b, c) === 'ID3' || (a === 0xff && b >= 0xe0)).toBe(true)
    }
  }
})
