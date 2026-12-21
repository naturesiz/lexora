/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { content } from '../../content'
import { PAIRS } from '../../engine/teachingTrial'
import { sceneFor, scenes, sceneText } from './scenes'

it('maps distinct bundled words to self-contained, opt-in animations', () => {
  expect(new Set(scenes.map(s => s.id)).size).toBe(scenes.length)
  for (const scene of scenes) {
    const word = content.wordById.get(scene.id)!
    expect(sceneFor(word)).toBe(scene)
    expect(sceneFor({ ...word, id: 'u-' + scene.id })).toBeUndefined()
    const svg = readFileSync('public/scenes/' + scene.id + '.svg', 'utf8')
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(doc.documentElement.localName).toBe('svg')
    expect(doc.querySelector('script,foreignObject,image,text,.play')).toBeNull()
    expect(svg).toContain('@keyframes')
    expect(svg).toContain('.play .')
    expect(svg).not.toContain('infinite')
    expect(svg).not.toMatch(/NaN|undefined/)
  }
})

it('draws every word except the comparison words of the teaching trial, which must not change', () => {
  // receipt had a scene before the trial began.
  const standard = PAIRS.map(p => p[1] as string).filter(id => id !== 'receipt')
  expect(content.words.filter(w => !sceneFor(w)).map(w => w.id).sort()).toEqual(standard.sort())
})

it('describes every scene in both languages', () => {
  for (const { id } of scenes) {
    const en = sceneText(id, 'en'), tr = sceneText(id, 'tr')
    expect(en, id).toMatch(/[.!?]$/)
    expect(tr, id).toMatch(/[.!?]$/)
    expect(tr, id).not.toBe(en)
  }
})
