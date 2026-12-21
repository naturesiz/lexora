import type { Word } from '../../content/schema'

// Explicit allowlist. Never build an asset path from a personal word or imported content.
export const scenes = [
  { id: 'dungeon', cue: 'scene.knock' },
  { id: 'cheap', cue: 'scene.chip' },
  { id: 'buy', cue: 'scene.man' },
  { id: 'morning', cue: null },
  { id: 'family', cue: null },
  { id: 'hungry', cue: null },
  { id: 'expensive', cue: null },
  { id: 'ticket', cue: null },
  { id: 'always', cue: null },
  { id: 'busy', cue: null },
  { id: 'weather', cue: null },
  { id: 'kitchen', cue: null },
  { id: 'quiet', cue: null },
  { id: 'early', cue: null },
  { id: 'open', cue: null },
  { id: 'easy', cue: null },
  { id: 'tired', cue: null },
  { id: 'friend', cue: null },
  { id: 'often', cue: null },
  { id: 'slow', cue: null },
  { id: 'wash', cue: null },
  { id: 'invite', cue: null },
  { id: 'journey', cue: null },
  { id: 'careful', cue: null },
  { id: 'receipt', cue: null },
  { id: 'crowded', cue: null },
  { id: 'healthy', cue: null },
  { id: 'arrive', cue: null },
  { id: 'improve', cue: null },
  { id: 'dangerous', cue: null },
  { id: 'deliberately', cue: null },
  { id: 'reluctant', cue: null },
  { id: 'borrow', cue: null },
  { id: 'persuade', cue: null },
  { id: 'avoid', cue: null },
  { id: 'struggle', cue: null },
  { id: 'diminish', cue: null },
  { id: 'vulnerable', cue: null },
  { id: 'bias', cue: null },
] as const

export function sceneFor(word: Word) {
  return scenes.find(s => s.id === word.id && s.id === word.word)
}
export type SceneId = typeof scenes[number]["id"]
