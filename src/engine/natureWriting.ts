import type { Story, Word } from '../content/schema'
import type { WordState } from '../db/types'

export function writingTargets(words: Word[], states: ReadonlyMap<string, WordState>, day: string) {
  return words.filter(w => {
    const s = states.get(w.id)
    return s?.natureDay === day && s.card && s.status !== 'suspended'
  })
}

export function storyFor(words: Word[], stories: Story[]) {
  const ids = new Set(words.map(w => w.id))
  let best: Story | undefined
  let score = 0
  for (const story of stories) {
    if (!story.id.startsWith('nature-') || !story.questions.length) continue
    const matches = story.words.filter(id => ids.has(id)).length
    if (matches > score) {
      best = story
      score = matches
    }
  }
  return best
}

function normalize(text: string) {
  return text.toLowerCase().replaceAll('’', "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim()
}

// Only count headwords and forms explicitly marked by content authors.
export function checkDraft(words: Word[], draft: string) {
  const text = ' ' + normalize(draft) + ' '
  const vocabulary = new Set<string>()
  const missing = words.filter(w => {
    const forms = [w.word, ...w.examples.map(ex => ex.match(/\{([^}]+)\}/)?.[1] ?? '')]
      .map(normalize).filter(Boolean)
    for (const form of forms) for (const token of form.split(' ')) vocabulary.add(token)
    return !forms.some(form => text.includes(' ' + form + ' '))
  })
  const hasContext = text.split(' ').some(token => /[a-z]/.test(token) && !vocabulary.has(token))
  return { missing, hasContext }
}
