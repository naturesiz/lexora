import { content } from '../../content'
import { SKILLS, type Skill } from '../../db/types'
import { difficultyOf, needsFollowUp, type Response } from '../../engine/placement'
import { grammarQuestion, listeningQuestion, meaningChoice, readingQuestion, type Lang } from '../../engine/questions/generate'
import type { Question } from '../../engine/questions/types'
import { pick } from '../../engine/random'

export interface BankItem { source: string; b: number; make: () => Question | null; guess: number }

export function buildBanks(lang: Lang): Record<Skill, BankItem[]> {
  const pool = content.words
  return {
    vocabulary: pool.map((w) => ({ source: w.id, b: difficultyOf(w.level), guess: 0.25, make: () => meaningChoice(w, { pool, lang }) })),
    grammar: content.grammarItems.map((g) => ({ source: g.id, b: difficultyOf(g.level), guess: 1 / g.options.length, make: () => grammarQuestion(g, lang) })),
    reading: content.passages.flatMap((p) => p.questions.map((q, i) => ({ source: p.id, b: difficultyOf(p.level), guess: 1 / q.options.length, make: () => readingQuestion(p, i, lang) }))),
    listening: content.listening.map((l) => ({ source: l.id, b: difficultyOf(l.level), guess: 1 / l.options.length, make: () => listeningQuestion(l, lang) })),
  }
}

export interface Probe { skill: Skill; item: BankItem; q: Question }

export function followUp(banks: Record<Skill, BankItem[]>, used: Record<Skill, Set<number>>,
  responses: Record<Skill, Response[]>, rng = Math.random): Probe[] {
  const probes: Probe[] = []
  for (const skill of SKILLS) {
    if (!needsFollowUp(responses[skill])) continue
    const bank = banks[skill]
    // A second question on the same passage is not independent evidence.
    const seen = new Set([...used[skill]].map(i => bank[i]?.source))
    for (const b of [5, 6]) {
      const item = pick(bank.filter(x => x.b === b && !seen.has(x.source)), rng)
      const q = item?.make()
      if (item && q) {
        probes.push({ skill, item, q })
        seen.add(item.source)
      }
    }
  }
  return probes
}
