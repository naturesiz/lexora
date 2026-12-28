import { CEFR_LEVELS } from './constants'
import type {
  Cefr, ContentPack, GrammarItem, GrammarTopic, ListeningItem, Passage, Scenario, Story, WeekSet, Word,
} from './schema'

export interface ContentRegistry {
  packs: ContentPack[]
  words: Word[]
  wordById: Map<string, Word>
  grammarTopics: GrammarTopic[]
  grammarItems: GrammarItem[]
  passages: Passage[]
  listening: ListeningItem[]
  stories: Story[]
  scenarios: Scenario[]
  weeks: WeekSet[]
  errors: string[]
}

/** The packs are validated and completed when the app is built (vite.config.ts), so opening it only collects them. */
export function buildRegistry(sources: Record<string, ContentPack>): ContentRegistry {
  const reg: ContentRegistry = {
    packs: [], words: [], wordById: new Map(), grammarTopics: [], grammarItems: [],
    passages: [], listening: [], stories: [], scenarios: [], weeks: [], errors: [],
  }
  for (const [path, pack] of Object.entries(sources).sort(([a], [b]) => a.localeCompare(b))) {
    reg.packs.push(pack)
    switch (pack.kind) {
      case 'vocabulary':
        for (const w of pack.items) {
          if (reg.wordById.has(w.id)) { reg.errors.push(`${path}: duplicate word id "${w.id}"`); continue }
          reg.wordById.set(w.id, w)
          reg.words.push(w)
        }
        break
      case 'grammar':
        reg.grammarTopics.push(...pack.topics)
        reg.grammarItems.push(...pack.items)
        break
      case 'reading': reg.passages.push(...pack.passages); break
      case 'listening': reg.listening.push(...pack.items); break
      case 'stories': reg.stories.push(...pack.stories); break
      case 'scenarios': reg.scenarios.push(...pack.scenarios); break
      case 'weeks': reg.weeks.push(...pack.sets); break
    }
  }
  const levelOrder = (l: Cefr) => CEFR_LEVELS.indexOf(l)
  reg.words.sort((a, b) => levelOrder(a.level) - levelOrder(b.level))
  if (reg.errors.length && import.meta.env.DEV) {
    console.warn('[content] invalid content skipped:', reg.errors)
  }
  return reg
}
