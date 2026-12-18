import { buildRegistry } from './registry'

// Placement, quizzes and Settings need the complete catalogue.
const raw = import.meta.glob('../../content/packs/*.json', { eager: true, import: 'default' })
export const content = buildRegistry(raw)

export * from './registry'
export * from './schema'
