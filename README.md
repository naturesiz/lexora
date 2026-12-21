# LEXORA — Adaptive English Learning PWA

A personal, adaptive English learning system that runs entirely on your device. No account, no server, no paid API.
Installable on iPhone, iPad, Mac, Windows and Android from the browser (no App Store, no Apple Developer membership).

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + tests + production build
npm run build && npm run preview   # test the real PWA (service worker) at http://localhost:4173
```

Requires Node 20+.

## What works today (v0.4.0)

- **Profiles** — several learners on one device, each with isolated data (words, reviews, attempts, stats, settings).
- **Adaptive placement test** — 20 questions, IRT/EAP estimation, separate levels for Vocabulary, Grammar, Reading, Listening.
- **Today screen** — auto-generated daily plan, continue button, level, new/due words, weekly activity, weakest skills, Memory Radar.
- **7-step learning loop** for new words (present → recognise → understand → use → recall → hear → new context), interleaved.
- **Flashcards** with 3D flip, Again/Hard/Good/Easy, **FSRS** scheduling (ts-fsrs), interval preview, keyboard shortcuts.
- **Active-recall reviews** that target each word's weakest Word DNA channel.
- **Question engine** — 15 question kinds, shuffled options, explanations of *why* a wrong answer is wrong.
- **Word DNA + Learning Score (0–100)**, separate from FSRS recall probability.
- **Practice** — Exam Yourself (5 presets), Mistake Lab (grammar patterns, missed words, confusion pairs + micro-lessons), Memory Radar, Knowledge Map, Story Mode, Real Life Simulator (branching dialogues), grammar/reading/listening drills.
- **Progress** — real-data analytics with explicit "not enough data" states.
- **Personal dictionary** — search, filters, favourites, custom words, CSV/JSON import & export.
- **Settings** — TR/EN UI, British/American voice, theme, text size, reduce motion, backup/restore, reset, delete profile, install guide.
- **Offline** — service worker precaches app + all content; recordings of the chosen accent are stored in the background; data in IndexedDB survives updates.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for honest status and known gaps, [ROADMAP.md](ROADMAP.md) for next phases.

## Install on iPhone / iPad
Deploy over HTTPS (see ROADMAP Phase 12 — any static host works: Netlify, Cloudflare Pages, GitHub Pages, Vercel), open in Safari → Share → **Add to Home Screen**.

## Docs
[ARCHITECTURE](ARCHITECTURE.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [LEARNING_ENGINE](LEARNING_ENGINE.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [ROADMAP](ROADMAP.md) · [PROJECT_STATUS](PROJECT_STATUS.md) · [DECISION_LOG](DECISION_LOG.md) · [HANDOFF](HANDOFF.md) · [AGENTS](AGENTS.md)

Content: original, CC BY 4.0 (see `content/packs/*.json`).
Recorded voices: synthesized with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0). After changing content, run `node scripts/audio/texts.mjs` and `scripts/audio/make-audio.py`.
