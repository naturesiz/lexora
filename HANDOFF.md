# Handoff

## State
v0.3.1 candidate, all phases 0–10 have a first working implementation. See PROJECT_STATUS.md for limits.

## Start here
1. `npm install && npm run check`
2. Read ARCHITECTURE.md, then LEARNING_ENGINE.md.
3. Next audit priorities: resolve ambiguous questions and verify PWA updates on iOS. See ROADMAP.md.

## Where things are
- Change a learning rule → `src/engine/*` + tests in `src/engine/engine.test.ts`.
- Add a screen → `src/features/<area>/`, route in `src/app/App.tsx`, strings in `src/i18n/en.ts` **and** `tr.ts` (typecheck enforces both).
- Change the DB → follow migration rules in DATABASE_SCHEMA.md.
- Visual change → tokens first (`src/design/tokens.css`), then component CSS.

## Gotchas
- `useProfile()` only works under `<RequireProfile>` (it reads a context, not the DB).
- Example sentences must mark the target word with `{braces}`; cloze and highlighting depend on it.
- Service worker only runs in `npm run preview`/production, not `npm run dev`.
