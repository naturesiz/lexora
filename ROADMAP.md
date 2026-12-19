# Roadmap

Personal vocabulary uses contextual examples for study. Further work includes feedback for unsupported forms at import.

| Phase | Scope | Status |
|---|---|---|
| 0 | Architecture, tooling, git | ✅ done |
| 1 | PWA infrastructure, design system | ✅ done |
| 2 | Multi-user profiles | ✅ done |
| 3 | Flashcards, word bank (120 words) | ✅ done — content needs to grow |
| 4 | FSRS + learning algorithm (DNA, score) | ✅ done |
| 5 | Adaptive placement test | ✅ done — item bank small (see below) |
| 6 | Adaptive question engine | ✅ done — all answer positions allowed by Fisher–Yates |
| 7 | Daily personalised plan | ✅ done |
| 8 | Progress & analytics | ✅ done |
| 9 | Innovative modules | ✅ first versions (Radar, DNA, Mistake Lab, Stories, Map, Exam, Simulator) |
| 10 | Settings, backup, offline | ✅ done (reminders limited, see status) |
| 11 | Security, tests, optimisation | 🟡 partial — Playwright flows in step 3 run before deployment on Chromium. Physical iOS testing remains open. |
| 12 | Production deployment | ⬜ not started |

## Next steps (priority order)
1. **Content** — grow to ~600 words per level (A1–B2 first), 10+ grammar items per topic, 3+ passages and 10+ listening items per level (currently 8). Calibrate placement item difficulty with real answer data.
2. **Deploy (Phase 12)** — static HTTPS host (Cloudflare Pages / Netlify / GitHub Pages). `npm run build` → `dist/`. Test Add to Home Screen on iPhone/iPad.
3. **E2E tests** — Playwright flows: onboarding, learn loop, review, backup round-trip, offline reload.
4. **Bundle size** — entry now 446.97 kB. Monitor the study chunk as vocabulary grows.
5. **FSRS personalisation** — optimise parameters per profile once ≥ 400 reviews exist.
6. **Sync (Supabase)** — auth, `sync/` module, tombstones for deletes, conflict tests.
7. **AI integration** — optional provider interface: generated examples, mistake explanations, open-ended writing feedback, conversational simulator. Validate all outputs with content schemas.
8. **Speaking** — pronunciation practice with Web Speech recognition (where supported).
9. **Reminders** — real push needs a server (Web Push; iOS 16.4+ for installed PWAs).
10. **Content tooling** — pack validator CLI, CSV→pack converter, pack import from Settings.
