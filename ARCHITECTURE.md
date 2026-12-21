# Architecture

```
content/packs/*.json      Learning content (vocabulary, grammar, reading, listening, stories, scenarios) — no code
public/audio/{emma,bella}    Recordings of all built-in texts, named by text hash; made by scripts/audio (not precached)
src/
  content/                zod schemas + registry (import.meta.glob → validated at startup, bad packs skipped)
  engine/                 PURE learning logic, no React, no DB — fully unit-tested
    fsrs.ts               ts-fsrs wrapper (scheduling, retrievability, interval preview)
    dna.ts                Word DNA evidence channels
    learningScore.ts      explainable 0–100 score
    learningLoop.ts       7-stage loop, adaptive review kinds, answer → rating
    placement.ts          Rasch/EAP adaptive test
    dailyPlan.ts          plan builder
    memoryRadar.ts        forgetting-risk ranking
    mistakes.ts           Mistake Lab analysis
    wordSelection.ts      which new words next
    questions/            question generators (pure: content + rng → Question)
  db/                     Dexie database, typed records, repository functions, backup/restore
  state/                  zustand UI store (active profile, toasts) + live-query hooks
  i18n/                   en.ts (master keys) + tr.ts (typed Record<StringKey,…>)
  design/                 tokens.css (single source of truth) + base/components/session/charts CSS
  components/             UI kit (ui.tsx) + SVG charts (charts.tsx)
  features/<area>/        screens: profiles, today, learn, placement, practice, progress, words, settings, session
  app/                    App (routes), Shell (sidebar/tab bar), PWA prompt, error boundary, appearance
```

## Data flow
UI → `db/repo.ts` (transactions) → IndexedDB. Screens read with `useLiveQuery`, so every write re-renders dependents automatically.
Engine functions are called with plain data; they never touch the DB.

## Layers & rules
1. `engine/` imports only `content/schema` types, `db/types` types and `lib/`. No React, no Dexie.
2. `features/` may use everything; cross-feature imports only for shared building blocks (`session/QuestionView`, `learn/WordFace`).
3. Every user-owned record has `profileId` (isolation) and `updatedAt` (future sync). IDs are UUIDs.
4. Routing: `HashRouter` → works on any static host without rewrite rules.
5. Focus mode routes (`/session/*`, `/placement`) render without navigation chrome.

## Future integrations (prepared, not implemented)
- **Supabase sync**: tables map 1:1 to Postgres tables keyed by `(profileId, id)`. Merge rule already exists in `db/backup.ts#importBackup` (last-write-wins by `updatedAt`). Add a `sync/` module that pushes rows with `updatedAt > lastSyncedAt` and pulls remote changes through the same merge. Deletes need tombstones (todo).
- **AI**: put providers behind an interface in `src/ai/` (e.g. `generateExamples(word)`, `explainMistake(question, answer)`); output must pass the same zod schemas as content packs before use.
