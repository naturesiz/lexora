import {
  packSchema, type ContentPack, type Word, type GrammarItem, type GrammarTopic,
  type Passage, type ListeningItem, type Story, type Scenario, type Cefr, CEFR_LEVELS,
} from './schema'

/**
 * Content registry. Every JSON file in /content/packs is bundled and validated at startup.
 * Adding content = dropping a new JSON file into /content/packs (no code change).
 * Invalid packs are skipped and reported via `contentErrors` (never crash the app).
 */

const raw = import.meta.glob('../../content/packs/*.json', { eager: true, import: 'default' }) as Record<string, unknown>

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
  errors: string[]
}

export function buildRegistry(sources: Record<string, unknown>): ContentRegistry {
  const reg: ContentRegistry = {
    packs: [], words: [], wordById: new Map(), grammarTopics: [], grammarItems: [],
    passages: [], listening: [], stories: [], scenarios: [], errors: [],
  }
  for (const [path, data] of Object.entries(sources).sort(([a], [b]) => a.localeCompare(b))) {
    const parsed = packSchema.safeParse(data)
    if (!parsed.success) {
      reg.errors.push(`${path}: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`)
      continue
    }
    const pack = parsed.data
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
    }
  }
  const levelOrder = (l: Cefr) => CEFR_LEVELS.indexOf(l)
  reg.words.sort((a, b) => levelOrder(a.level) - levelOrder(b.level))
  return reg
}

export const content: ContentRegistry = buildRegistry(raw)

if (content.errors.length && import.meta.env.DEV) {
  console.warn('[content] invalid content skipped:', content.errors)
}

export * from './schema'
