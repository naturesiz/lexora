# Database Schema (IndexedDB via Dexie) — version 4

DB name `lexora`. Defined in `src/db/db.ts`, types in `src/db/types.ts`.

| Table | Primary key | Indexes | Purpose |
|---|---|---|---|
| profiles | id | updatedAt | Profile, CEFR levels per skill, settings |
| wordStates | [profileId+wordId] | profileId, [profileId+due], [profileId+status], updatedAt | FSRS card, Word DNA, loop stage, favourite, suspended |
| attempts | id | profileId, [profileId+at], [profileId+skill], [profileId+topic], [profileId+kind+at], [profileId+wordId+at], updatedAt | Every answered question (kind, skill, topic, correct, ms, chosen/expected when wrong) |
| reviewLogs | id | profileId, [profileId+at], [profileId+wordId], updatedAt | FSRS review history (rating, state before, R before) |
| dailyStats | [profileId+date] | profileId, updatedAt | Per-day active ms, reviews, new words, answers |
| placements | id | profileId, [profileId+at], updatedAt | Placement results per skill (θ, SE, level) |
| customWords | id (`u-<uuid>`) | profileId, updatedAt | User-added dictionary words |
| meta | key | — | reserved |

Content (built-in words, grammar…) is **not** stored in the DB; it is bundled JSON. Word states reference content by `wordId`.

## Isolation
A globally keyed attempt, review log, placement or custom word may only replace a record belonging to the same profile. Conflicts count as skipped.
Every user table carries `profileId`; all queries filter by it. `deleteProfile` / `clearProfileData` delete by `profileId` in one transaction. Covered by `src/db/db.test.ts`.

## Migrations
1. Never edit a released `.version(n)`. Add `.version(n+1).stores({...}).upgrade(tx => ...)`.
2. Upgrades must be idempotent and must not drop user data.
3. Bump `DB_SCHEMA_VERSION`; add a test that seeds version n data and opens version n+1.
4. Backups carry `schemaVersion`; `parseBackup` must accept older formats.

## Backup format
`{ app:'lexora', format:1, schemaVersion, exportedAt, profiles[], wordStates[], attempts[], reviewLogs[], dailyStats[], placements[], customWords[] }`. Import merges by `updatedAt` (newer wins), validates with zod, rejects orphan records.

### Restore validation

Version 1 requires all seven exported arrays and valid profile references. The reader accepts v1 settings without voiceURI or showTranslations. A new database version needs an explicit reader or converter for the next shape. Duplicate primary keys, invalid records and unsupported versions fail before writing. Preview reads the same merge rules as restore. Files larger than 32 MiB trigger a memory warning before reading, with the option to continue.

## Version 2
Keep all stores and indexes. Default legacy profiles to adaptive study without changing their timestamps. Profile settings may carry learningMode (adaptive or nature). Word states optionally record natureDay at graduation and natureTestDay at the last quick test, both local YYYY-MM-DD. Omitted fields in v1 imports imply adaptive mode and no Nature membership. Exports use schemaVersion 2. Readers support versions 1 and 2.

## Version 3
Add compound attempt indexes for per-profile type and word history. IndexedDB builds them without rewriting answers. Optional unassisted records an uninterrupted answer without hint or typo. Missing values are unknown and never provide a speed bonus. Export schema 3 and accept 1–3. Older apps cannot import v3 files.

## Version 4

Keep stores and indexes unchanged. Nature quick review attempts now carry optional `natureReview` with local ISO calendar keys `learned` and `reviewed` and a boolean `hintUsed`. The original graduation date and local save date travel with the answer across time zones. Older records remain untouched. Other reviews and the optional writing workshop do not create a Nature measurement. Export schema 4 and accept schemas 1–4. Earlier clients cannot import version 4 backups.

## Version 5

Keep stores and indexes unchanged. Word states may carry optional `technique` (`standard` or `plan-1`), set when a word is first taught. Existing rows remain untouched, since how they were taught is unknown. Export schema 5 and accept schemas 1–5. Earlier clients cannot import version 5 backups.

## Settings resets

Learning reset clears word states (including favourites), review logs, daily totals and non-placement attempts. It keeps placement attempts, results and profile level. Placement reset clears only placement attempts, placement results, level fields and placement date. Both operations retain custom words and settings. Deleting a profile still removes all its rows.

## Version 6

Keep stores and indexes unchanged. Word states may carry optional `natureStreak`, the days in a row a word was written without help in the Nature review. It starts with the next review. Profile settings may carry optional `natureReview` (`daily` or `spaced`). Export schema 6 and accept schemas 1–6. Earlier clients cannot import version 6 backups.

`meta` also holds `backup:<profileId>` (last backup and reminder dates of this device) and `progress:<profileId>` (cached totals). Neither is exported. Both are removed with the profile.

## Version 7

Keep stores and indexes unchanged. Word states may carry optional `relearn`: `sessions` (local day and whether the first try succeeded), `missed` (last day with a mistake or hint) and `cue` (the learner's own link). It is set only in the Lasting tab. Export schema 7 and accept schemas 1–7. Earlier clients cannot import version 7 backups.

## Version 8

Keep stores and indexes unchanged. Word states may carry optional `week`: `group` (the three word ids joined with `+`), `days` (local day and whether the first try succeeded), `wrote` (last day written from memory) and `missed` (last day with a mistake or hint). It is set only by a seven-day set. Export schema 8 and accept schemas 1–8. Earlier clients cannot import version 8 backups.
