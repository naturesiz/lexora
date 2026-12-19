# Decision Log

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-12-18 | React 19 + TypeScript (strict) + Vite 8 | Mature ecosystem, fast builds, easy for other agents to work on |
| 2 | 2026-12-18 | PWA via vite-plugin-pwa (generateSW, `registerType: prompt`) | Installable without App Store; user confirms updates; IndexedDB untouched by SW updates |
| 3 | 2026-12-18 | IndexedDB via Dexie 4 + dexie-react-hooks live queries | Offline, large quota, reactive UI without a custom cache layer |
| 4 | 2026-12-18 | zustand only for UI state | Learning data already reactive via live queries; avoids duplicated state |
| 5 | 2026-12-18 | ts-fsrs for scheduling | Maintained reference implementation of FSRS |
| 6 | 2026-12-18 | Content as validated JSON packs (zod) under `/content/packs` | Content independent from code; new packs need no code changes; same schema can validate AI output later |
| 7 | 2026-12-18 | Authoring convention: first option is correct; engine shuffles | Simple, reviewable authoring; answers are independent of display order |
| 8 | 2026-12-18 | HashRouter | Works on any static host and in iOS standalone mode without rewrite rules |
| E2E | 2026-12-18 | Run Playwright against Vite preview after the build job | Tests the production service worker and blocks Pages deployment on browser failures |
| 9 | 2026-12-18 | Hand-written SVG charts instead of a chart library | Smaller bundle, full token control, consistent look |
| 10 | 2026-12-18 | Web Speech API for pronunciation/listening | Free, on-device, offline on Apple platforms |
| 11 | 2026-12-18 | String UUID ids + `updatedAt` on every record | Ready for last-write-wins sync (Supabase) |
| 12 | 2026-12-18 | Learning Score separate from FSRS recall probability | Requirement §8; they answer different questions |
| 13 | 2026-12-18 | Self-rated flashcards don't update Word DNA | DNA should hold objective evidence only |
| 14 | 2026-12-18 | Fonts bundled (@fontsource Inter + Newsreader) | Offline + consistent typography on all devices |
| 15 | 2026-12-18 | Turkish default UI for Turkish devices, switchable per profile | Target audience; each profile chooses |
| 16 | 2026-12-18 | Rank on-device voices instead of paid neural TTS | Free and offline; paid cloud TTS would send text to a third party and needs owner approval |
| 17 | 2026-12-18 | Translations stored next to content (`examplesTr`, `paragraphsTr`), revealed on tap, never shown before answering | Helps comprehension without turning recall into reading Turkish |
| 18 | 2026-12-18 | Comprehension checks name their example (`check.ex`) | Prevents question/sentence mismatches |
| 19 | 2026-12-18 | SW update check on `visibilitychange` | iOS standalone PWAs resume rather than reload |
| Loading | 2026-12-18 | Split study content from reading, listening and scenarios at route boundaries | Today uses vocabulary across levels for selection and progress. Workbox precaches every chunk for offline use. |
| 20 | 2026-12-19 | Use unmodified Fisher–Yates for option display | Every answer position, including the first, must be possible; authored options and answer keys remain unchanged |
| D1 | 2026-12-20 | Pin v1 backup validation separately from the Dexie version and preview in a read-only transaction | Unknown input must not reach writes. Recheck timestamps at confirmation so a preview cannot override fresher local data. |
