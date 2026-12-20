import { BACKUP_FORMAT, backupSchema, type BackupFile } from './backupSchema'
import { db, DB_SCHEMA_VERSION } from './db'
import type { Table } from 'dexie'

export { BACKUP_FORMAT, type BackupFile } from './backupSchema'

/**
 * Backup / restore. The file is plain JSON that stays on the user's device.
 * Import MERGES: a record is written only if it is new or newer (`updatedAt`) than the local copy.
 * The same last-write-wins rule is the planned basis for future cloud sync (see ARCHITECTURE.md).
 */

const TABLES = ['wordStates', 'attempts', 'reviewLogs', 'dailyStats', 'placements', 'customWords'] as const

export async function exportBackup(profileId?: string): Promise<BackupFile> {
  const byProfile = <T extends { profileId: string }, K, Insert>(t: Table<T, K, Insert>): Promise<T[]> =>
    profileId ? t.where('profileId').equals(profileId).toArray() : t.toArray()
  const [profiles, wordStates, attempts, reviewLogs, dailyStats, placements, customWords] = await Promise.all([
    profileId ? db.profiles.where('id').equals(profileId).toArray() : db.profiles.toArray(),
    byProfile(db.wordStates), byProfile(db.attempts), byProfile(db.reviewLogs),
    byProfile(db.dailyStats), byProfile(db.placements), byProfile(db.customWords),
  ])
  return {
    app: 'lexora', format: BACKUP_FORMAT, schemaVersion: DB_SCHEMA_VERSION, exportedAt: Date.now(),
    profiles, wordStates, attempts, reviewLogs, dailyStats, placements, customWords,
  }
}

export function parseBackup(text: string): { ok: true; data: BackupFile } | { ok: false; error: string } {
  let json: unknown
  try { json = JSON.parse(text) } catch { return { ok: false, error: 'invalid-json' } }
  return validateBackup(json)
}

function validateBackup(json: unknown): ReturnType<typeof parseBackup> {
  if (json && typeof json === 'object' && 'app' in json && json.app === 'lexora' &&
    'schemaVersion' in json && 'format' in json && (!backupSchema.shape.schemaVersion.safeParse(json.schemaVersion).success || json.format !== BACKUP_FORMAT)) {
    return { ok: false, error: 'unsupported-version' }
  }
  const r = backupSchema.safeParse(json)
  if (!r.success) return { ok: false, error: 'invalid-format' }
  const ids = new Set(r.data.profiles.map((p) => p.id))
  if (ids.size !== r.data.profiles.length) return { ok: false, error: 'duplicate-records' }
  for (const t of TABLES) {
    const keys = new Set<string>()
    for (const row of r.data[t]) {
      if (!ids.has(row.profileId)) return { ok: false, error: 'orphan-records' }
      const key = 'id' in row ? row.id : JSON.stringify([row.profileId, 'date' in row ? row.date : row.wordId])
      if (keys.has(key)) return { ok: false, error: 'duplicate-records' }
      keys.add(key)
    }
  }
  return { ok: true, data: r.data }
}

export interface ImportReport { profiles: number; written: number; skipped: number }

export async function importBackup(input: unknown): Promise<ImportReport> {
  const checked = validateBackup(input)
  if (!checked.ok) throw new Error(checked.error)
  return mergeBackup(checked.data, 'rw')
}

export function previewBackup(data: BackupFile): Promise<ImportReport> {
  return mergeBackup(data, 'r')
}

async function mergeBackup(data: BackupFile, mode: 'r' | 'rw'): Promise<ImportReport> {
  const report: ImportReport = { profiles: data.profiles.length, written: 0, skipped: 0 }
  const tables = { profiles: db.profiles, wordStates: db.wordStates, attempts: db.attempts, reviewLogs: db.reviewLogs, dailyStats: db.dailyStats, placements: db.placements, customWords: db.customWords }
  await db.transaction(mode, Object.values(tables), async () => {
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
        if (mode === 'rw') await t.put(row)
        report.written++
      }
    }
  })
  return report
}

export function backupFileName(now = new Date()): string {
  return `lexora-backup-${now.toISOString().slice(0, 10)}.json`
}
