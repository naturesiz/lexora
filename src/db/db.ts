import Dexie, { type EntityTable, type Table } from 'dexie'
import type {
  Attempt, CustomWord, DailyStat, PlacementResult, Profile, ReviewLogEntry, WordState,
} from './types'

/**
 * LEXORA local database (IndexedDB via Dexie).
 *
 * MIGRATION RULES (read before changing):
 *  1. Never edit an existing `.version(n)` block once released. Add `.version(n + 1)`.
 *  2. Only list indexed fields in stores(); other fields are stored automatically.
 *  3. Use `.upgrade(tx => …)` to transform existing rows. Upgrades must be idempotent.
 *  4. Add a test in src/db/db.test.ts that opens the previous version with data and upgrades it.
 *  See DATABASE_SCHEMA.md.
 */
export class LexoraDB extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  wordStates!: Table<WordState, [string, string]>
  attempts!: EntityTable<Attempt, 'id'>
  reviewLogs!: EntityTable<ReviewLogEntry, 'id'>
  dailyStats!: Table<DailyStat, [string, string]>
  placements!: EntityTable<PlacementResult, 'id'>
  customWords!: EntityTable<CustomWord, 'id'>
  meta!: Table<{ key: string; value: unknown }, string>

  constructor(name = 'lexora') {
    super(name)
    this.version(1).stores({
      profiles: 'id, updatedAt',
      wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt',
      attempts: 'id, profileId, [profileId+at], [profileId+skill], [profileId+topic], updatedAt',
      reviewLogs: 'id, profileId, [profileId+at], [profileId+wordId], updatedAt',
      dailyStats: '[profileId+date], profileId, updatedAt',
      placements: 'id, profileId, [profileId+at], updatedAt',
      customWords: 'id, profileId, updatedAt',
      meta: 'key',
    })
    this.version(2).stores({}).upgrade(tx =>
      tx.table<Profile>('profiles').toCollection().modify(profile => {
        profile.settings.learningMode ??= 'adaptive'
      }))
    // IndexedDB backfills these indexes. Leave historical timing quality unknown.
    this.version(3).stores({
      attempts: 'id, profileId, [profileId+at], [profileId+skill], [profileId+topic], updatedAt, [profileId+kind+at], [profileId+wordId+at]',
    }).upgrade(() => { /* No existing row can prove that a hint was not used. */ })
    this.version(4).stores({}).upgrade(() => {
      // Older reviews have no reliable source or local review date. Do not backfill.
    })
    this.version(5).stores({}).upgrade(() => {
      // Words started earlier have no record of how they were taught. Leave technique unset.
    })
    this.version(6).stores({}).upgrade(() => {
      // natureStreak starts with the next review. Guessing it from old answers could hide a word too early.
    })
    this.version(7).stores({}).upgrade(() => {
      // relearn is set only when the learner adds a word to the Lasting tab.
    })
    this.version(8).stores({}).upgrade(() => {
      // week is set only when the learner starts a seven-day set.
    })
  }
}

export const DB_SCHEMA_VERSION = 8

export let db = new LexoraDB()

/** Test helper: swap the database instance (each test gets a fresh one). */
export function __setDb(next: LexoraDB) {
  db = next
}

/** Ask the browser not to evict our data under storage pressure (important on iOS). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
