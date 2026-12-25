import { buildRegistry } from './registry'
import type { ContentPack } from './schema'

// Placement, quizzes and Settings need the complete catalogue.
const raw = import.meta.glob<ContentPack>('../../content/packs/*.json', { eager: true, import: 'default' })
export const content = buildRegistry(raw)

export * from './registry'
export type * from './schema'
