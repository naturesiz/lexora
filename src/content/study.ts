import { buildRegistry } from './registry'
import type { ContentPack } from './schema'

// Today needs vocabulary across levels, grammar and story availability.
// Defer the other bundled activities until a route uses the full catalogue.
// Excluding only known files keeps newly added packs discoverable by kind.
const raw = import.meta.glob<ContentPack>([
  '../../content/packs/*.json',
  '!../../content/packs/{reading,listening,scenarios}-*.json',
], { eager: true, import: 'default' })

export const content = buildRegistry(raw)
