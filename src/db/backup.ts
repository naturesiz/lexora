import { z } from 'zod'
import { db, DB_SCHEMA_VERSION } from './db'
import type { Table } from 'dexie'

/**
 * Backup / restore. The file is plain JSON that stays on the user's device.
 * Import MERGES: a record is written only if it is new or newer (`updatedAt`) than the local copy.
 * The same last-write-wins rule is the planned basis for future cloud sync (see ARCHITECTURE.md).
 */

export const BACKUP_FORMAT = 1

const rec = z.object({ profileId: z.string(), updatedAt: z.number() }).passthrough()
const backupSchema = z.object({
  app: z.literal('lexora'),
  format: z.number().int().max(BACKUP_FORMAT),
  schemaVersion: z.number().int(),
  exportedAt: z.number(),
  profiles: z.array(z.object({ id: z.string(), name: z.string(), updatedAt: z.number(), settings: z.object({}).passthrough() }).passthrough()),
  wordStates: z.array(rec),
  attempts: z.array(rec),
  reviewLogs: z.array(rec),
  dailyStats: z.array(rec),
  placements: z.array(rec),
  customWords: z.array(rec),
})
export type BackupFile = z.infer<typeof backupSchema>

const TABLES = ['wordStates', 'attempts', 'reviewLogs', 'dailyStats', 'placements', 'customWords'] as const

export async function exportBackup(profileId?: string): Promise<BackupFile> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byProfile = (t: Table<any, any>): Promise<unknown[]> =>
    profileId ? t.where('profileId').equals(profileId).toArray() : t.toArray()
  const [profiles, wordStates, attempts, reviewLogs, dailyStats, placements, customWords] = await Promise.all([
    profileId ? db.profiles.where('id').equals(profileId).toArray() : db.profiles.toArray(),
    byProfile(db.wordStates), byProfile(db.attempts), byProfile(db.reviewLogs),
    byProfile(db.dailyStats), byProfile(db.placements), byProfile(db.customWords),
  ])
  return {
    app: 'lexora', format: BACKUP_FORMAT, schemaVersion: DB_SCHEMA_VERSION, exportedAt: Date.now(),
    profiles, wordStates, attempts, reviewLogs, dailyStats, placements, customWords,
  } as unknown as BackupFile
}

export function parseBackup(text: string): { ok: true; data: BackupFile } | { ok: false; error: string } {
  let json: unknown
  try { json = JSON.parse(text) } catch { return { ok: false, error: 'invalid-json' } }
  const r = backupSchema.safeParse(json)
  if (!r.success) return { ok: false, error: 'invalid-format' }
  const ids = new Set(r.data.profiles.map((p) => p.id))
  for (const t of TABLES) {
    if (r.data[t].some((x) => !ids.has(x.profileId))) return { ok: false, error: 'orphan-records' }
  }
  return { ok: true, data: r.data }
}

export interface ImportReport { profiles: number; written: number; skipped: number }

export async function importBackup(data: BackupFile): Promise<ImportReport> {
  const report: ImportReport = { profiles: data.profiles.length, written: 0, skipped: 0 }
  const tables = { profiles: db.profiles, wordStates: db.wordStates, attempts: db.attempts, reviewLogs: db.reviewLogs, dailyStats: db.dailyStats, placements: db.placements, customWords: db.customWords }
  await db.transaction('rw', Object.values(tables), async () => {
    for (const [name, table] of Object.entries(tables)) {
      const rows = (data as unknown as Record<string, Array<{ updatedAt: number }>>)[name] ?? []
      for (const row of rows) {
        const t = table as unknown as Table<{ updatedAt: number }, unknown>
        const key = t.schema.primKey.keyPath
        const k = Array.isArray(key) ? key.map((p) => (row as Record<string, unknown>)[p]) : (row as Record<string, unknown>)[key as string]
        const existing = await t.get(k as never)
        // Globally keyed rows can collide across profiles. Timestamps only
        // decide between revisions from the same owner.
        if (existing && 'profileId' in existing && (!('profileId' in row) || existing.profileId !== row.profileId)) {
          report.skipped++
          continue
        }
        if (existing && existing.updatedAt >= row.updatedAt) { report.skipped++; continue }
        await t.put(row)
        report.written++
      }
    }
  })
  return report
}

export function backupFileName(now = new Date()): string {
  return `lexora-backup-${now.toISOString().slice(0, 10)}.json`
}
