# AGENTS.md — instructions for coding agents (Codex, Claude, others)

## Commands
- Install: `npm install`
- Dev server: `npm run dev`
- Must pass before any commit: `npm run check` (= `tsc -b && vitest run && vite build`)

## Rules
1. TypeScript strict; no `any` except where documented. Keep `noUncheckedIndexedAccess` happy.
2. `src/engine/` stays pure (no React, no Dexie, no DOM). Add/adjust tests for every engine change.
3. Never hard-code colours/sizes in components: use tokens from `src/design/tokens.css`.
4. Every user-visible string goes in `src/i18n/en.ts` and `src/i18n/tr.ts`.
5. Every user-owned record needs `profileId` + `updatedAt`. Never query user tables without `profileId`.
6. DB changes: new Dexie version + upgrade + test. Never edit released versions.
7. Content: JSON packs in `content/packs`, valid per `src/content/schema.ts`, first option = correct answer, examples mark target with `{}`. Only original or properly licensed content.
8. Never show fake data. Analytics must return `null`/"not enough data" below their thresholds.
9. Don't mark features as done in PROJECT_STATUS.md unless verified.
10. Update PROJECT_STATUS.md, DECISION_LOG.md (for architectural decisions) and ROADMAP.md when you finish work.
