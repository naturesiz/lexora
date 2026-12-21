/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { content } from '../../content'
import { sceneFor, scenes } from './scenes'

it('maps 30 distinct bundled words to self-contained, opt-in animations', () => {
  expect(new Set(scenes.map(s => s.id)).size).toBe(30)
  for (const scene of scenes) {
    const word = content.wordById.get(scene.id)!
    expect(sceneFor(word)).toBe(scene)
    expect(sceneFor({ ...word, id: 'u-' + scene.id })).toBeUndefined()
    const svg = readFileSync('public/scenes/' + scene.id + '.svg', 'utf8')
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(doc.documentElement.localName).toBe('svg')
    expect(doc.querySelector('script,foreignObject,image,.play')).toBeNull()
    expect(svg).toContain('@keyframes')
    expect(svg).toContain('.play .')
    expect(svg).not.toContain('infinite')
  }
})
