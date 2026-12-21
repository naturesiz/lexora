import { db } from './db'

/**
 * When this device last handed a backup file to the browser. Kept in `meta`, so it is not part of a backup:
 * restoring a file on another device says nothing about that device having its own copy.
 */
interface BackupRecord { lastBackupAt?: number; snoozedAt?: number }
const key = (profileId: string) => 'backup:' + profileId

export async function getBackupRecord(profileId: string): Promise<BackupRecord> {
  return ((await db.meta.get(key(profileId)))?.value as BackupRecord | undefined) ?? {}
}

export async function markBackedUp(profileIds: string[], at = Date.now()) {
  await db.meta.bulkPut(profileIds.map(id => ({ key: key(id), value: { lastBackupAt: at } satisfies BackupRecord })))
}

export async function snoozeBackup(profileId: string, at = Date.now()) {
  await db.transaction('rw', db.meta, async () => {
    await db.meta.put({ key: key(profileId), value: { ...await getBackupRecord(profileId), snoozedAt: at } })
  })
}
