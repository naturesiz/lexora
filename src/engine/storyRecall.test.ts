import { content } from '../content'
import type { Attempt, WordState } from '../db/types'
import { PAIRS } from './teachingTrial'
import { DAY_MS } from '../lib/date'
import { groupTexts, knownMarks, markQuestion, recallDue, scenarioMarks, storyMarks, storyTokens, textHistory } from './storyRecall'
import { stripBraces } from './text'

const marked = [
  ...content.stories.map(s => ({ id: s.id, level: s.level, words: s.words, marks: storyMarks(s) })),
  ...content.scenarios.map(s => ({ id: s.id, level: s.level, words: s.words ?? [], marks: scenarioMarks(s) })),
].filter(x => x.marks.length)
const known = (...ids: string[]) => new Map(ids.map(id => [id, { introducedAt: 1 } as WordState]))

describe('marked words of stories and dialogues', () => {
  it('names one bundled word per mark, in order, and never a word of the running trial', () => {
    expect(marked).toHaveLength(78)
    const trial = new Set(PAIRS.flat() as string[])
    for (const { id, words, marks } of marked) {
      expect(marks.map(m => m.wordId), id).toEqual(words)
      expect(new Set(words).size, id).toBe(words.length)
      for (const { wordId, sentence } of marks) {
        const word = content.wordById.get(wordId)!
        expect(word, `${id} ${wordId}`).toBeTruthy()
        expect(trial.has(wordId), `${id} ${wordId}`).toBe(false)
        expect(sentence.match(/\{/g), sentence).toHaveLength(1)
        const form = /\{(.+)\}/.exec(sentence)![1]!.toLowerCase()
        const forms = [word.word, ...word.examples.map(e => /\{(.+?)\}/.exec(e)![1]!), ...word.family.map(f => f.split(' (')[0]!)].map(f => f.toLowerCase())
        // A form the word page does not list has to start like the word itself.
        expect(forms.includes(form) || form.startsWith(word.word.slice(0, 3)), `${id} ${form}`).toBe(true)
      }
    }
  })

  it('meets every word outside the trial in a story or dialogue', () => {
    const met = new Set([...content.stories, ...content.scenarios].flatMap(x => x.words ?? []))
    const trial = new Set(PAIRS.flat() as string[])
    expect(content.words.filter(w => !met.has(w.id) && !trial.has(w.id)).map(w => w.id)).toEqual([])
  })

  it('shows every paragraph unchanged and links every mark', () => {
    for (const s of content.stories) {
      const tokens = storyTokens(s, content.wordById)
      expect(tokens.map(p => p.map(x => x.text).join(''))).toEqual(s.paragraphs.map(stripBraces))
      if (storyMarks(s).length) expect(tokens.flat().flatMap(x => x.wordId ?? [])).toEqual(s.words)
    }
  })

  it('leads every dialogue to an end, with a natural reply and Turkish help at every step', () => {
    for (const s of content.scenarios) {
      const seen = new Set<string>()
      const visit = (id: string) => {
        if (seen.has(id)) return
        seen.add(id)
        for (const c of s.nodes[id]!.choices) visit(c.next)
      }
      visit(s.start)
      expect([...seen].sort(), s.id).toEqual(Object.keys(s.nodes).sort())
      expect(Object.values(s.nodes).some(n => !n.choices.length), s.id).toBe(true)
      for (const n of Object.values(s.nodes)) {
        if (n.choices.length) expect(n.choices.some(c => c.quality === 'great'), `${s.id} ${n.line}`).toBe(true)
        if (s.words) expect([n.lineTr, ...n.choices.map(c => c.feedbackTr)].every(Boolean), s.id).toBe(true)
      }
    }
  })
})

it('asks only studied words, in the sentence of the text, and ties the answer to it', () => {
  const story = content.stories.find(s => s.id === 's-bank-wrong-party')!
  const marks = knownMarks(storyMarks(story), known('forget', 'invite', 'family'))
  expect(marks.map(m => m.wordId)).toEqual(['invite', 'forget'])
  const q = markQuestion(story.id, marks[1]!, content.wordById.get('forget')!, { pool: content.words, lang: 'en' })!
  expect(q).toMatchObject({ kind: 'cloze-context', format: 'typed', wordId: 'forget', itemId: 's-bank-wrong-party@forget', answer: 'forgot' })
  expect(q.prompt).toContain('You _____ your cake!')
  expect(q.near).not.toContain('forgot')
})

describe('planned recall', () => {
  const now = new Date(2026, 11, 24, 9).getTime()
  const at = (days: number, itemId = 's-a#0') => ({ itemId, at: now - days * DAY_MS }) as Attempt

  it('waits a day after reading, a week after the first recall, three weeks after the second, then stops', () => {
    const due = (...a: Attempt[]) => recallDue(textHistory(a).get('s-a'), now)
    expect(due()).toBe(false)
    expect(due(at(0))).toBe(false)
    expect(due(at(1))).toBe(true)
    const one = [at(9), at(6, 's-a@lend')]
    expect(due(...one)).toBe(false)
    expect(due(at(10), at(7, 's-a@lend'), at(7, 's-a@hope'))).toBe(true)
    expect(due(at(40), at(30, 's-a@lend'), at(20, 's-a@lend'))).toBe(false)
    expect(due(at(40), at(30, 's-a@lend'), at(21, 's-a@lend'))).toBe(true)
    expect(due(at(90), at(80, 's-a@lend'), at(70, 's-a@lend'), at(40, 's-a@lend'))).toBe(false)
  })

  it('separates stories, dialogues and ordinary questions', () => {
    const h = textHistory([at(2), at(1, 'sc-b:n1'), at(0, 'lend'), at(0, 'a+b+c')])
    expect([...h.keys()]).toEqual(['s-a', 'sc-b'])
  })

  it('puts due texts first, then unread ones with the most studied words, and shows each once', () => {
    const texts = [{ id: 's-a' }, { id: 's-b' }, { id: 's-c' }, { id: 's-d' }]
    const words: Record<string, string[]> = { 's-a': ['x', 'y'], 's-b': ['x', 'y'], 's-c': ['x', 'y', 'z'], 's-d': ['q'] }
    const g = groupTexts(texts, t => words[t.id]!.map(wordId => ({ wordId, sentence: '' })), known('x', 'y', 'z'), textHistory([at(3)]), now)
    expect(g.due.map(t => t.id)).toEqual(['s-a'])
    expect(g.forYou.map(t => t.id)).toEqual(['s-c', 's-b'])
    expect(g.rest.map(t => t.id)).toEqual(['s-d'])
  })
})
