import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { content } from '../../content'
import { CEFR_LEVELS, type Cefr } from '../../content/schema'
import { recordAnswer, savePlacement } from '../../db/repo'
import { SKILLS, type PlacementSkillResult, type Skill } from '../../db/types'
import { difficultyOf, estimate, ITEMS_PER_SKILL, nextItemIndex, overallLevel, strengthsAndWeaknesses, thetaToLevel, type Response } from '../../engine/placement'
import { grammarQuestion, listeningQuestion, meaningChoice, readingQuestion } from '../../engine/questions/generate'
import type { Question } from '../../engine/questions/types'
import { useLang, useProfile, useT } from '../../state/hooks'
import { useSessionSave } from '../session/useSessionSave'
import { QuestionView } from '../session/QuestionView'
import { SessionFrame } from '../session/SessionFrame'
import { LevelBadge } from '../../components/ui'
import type { Lang } from '../../engine/questions/generate'

interface BankItem { b: number; make: () => Question | null; guess: number }

function buildBanks(lang: Lang): Record<Skill, BankItem[]> {
  const pool = content.words
  return {
    vocabulary: pool.map((w) => ({ b: difficultyOf(w.level), guess: 0.25, make: () => meaningChoice(w, { pool, lang }) })),
    grammar: content.grammarItems.map((g) => ({ b: difficultyOf(g.level), guess: 1 / g.options.length, make: () => grammarQuestion(g, lang) })),
    reading: content.passages.flatMap((p) => p.questions.map((q, i) => ({ b: difficultyOf(p.level), guess: 1 / q.options.length, make: () => readingQuestion(p, i, lang) }))),
    listening: content.listening.map((l) => ({ b: difficultyOf(l.level), guess: 1 / l.options.length, make: () => listeningQuestion(l, lang) })),
  }
}

export function PlacementSession() {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const banks = useMemo(() => buildBanks(lang), [lang])
  const save = useSessionSave()
  const [started, setStarted] = useState(false)
  const [skillIdx, setSkillIdx] = useState(0)
  const [responses, setResponses] = useState<Record<Skill, Response[]>>({ vocabulary: [], grammar: [], reading: [], listening: [] })
  const used = useRef<Record<Skill, Set<number>>>({ vocabulary: new Set(), grammar: new Set(), reading: new Set(), listening: new Set() })
  const [current, setCurrent] = useState<{ q: Question; item: BankItem } | null>(null)
  const [result, setResult] = useState<Record<Skill, PlacementSkillResult> | null>(null)

  const skill = SKILLS[skillIdx]
  const totalItems = SKILLS.reduce((a, s) => a + ITEMS_PER_SKILL[s], 0)
  const answeredCount = SKILLS.reduce((a, s) => a + responses[s].length, 0)

  // Pick next item adaptively
  useEffect(() => {
    if (!started || !skill || result) return
    const rs = responses[skill]
    if (rs.length >= ITEMS_PER_SKILL[skill]) {
      if (skillIdx < SKILLS.length - 1) setSkillIdx(skillIdx + 1)
      else finish()
      return
    }
    const theta = estimate(rs).theta
    const bank = banks[skill]
    const idx = nextItemIndex(bank, used.current[skill], theta)
    if (idx == null) {
      if (skillIdx < SKILLS.length - 1) setSkillIdx(skillIdx + 1)
      else finish()
      return
    }
    used.current[skill].add(idx)
    const item = bank[idx] as BankItem
    const q = item.make()
    if (q) setCurrent({ q, item })
  }, [started, skillIdx, responses]) // eslint-disable-line react-hooks/exhaustive-deps

  function finish() {
    const res = Object.fromEntries(SKILLS.map((s) => {
      const e = estimate(responses[s])
      return [s, { level: thetaToLevel(e.theta), theta: e.theta, se: e.se, answered: responses[s].length, correct: responses[s].filter((r) => r.correct).length }]
    })) as Record<Skill, PlacementSkillResult>
    const overall = overallLevel(SKILLS.map((s) => ({ skill: s, level: res[s].level, theta: res[s].theta })))
    void save.run(async () => {
      await savePlacement(p.id, { overall, skills: res })
      setResult(res)
    })
  }

  if (!started) {
    return (
      <SessionFrame progress={0} confirmExit={false}>
        <div className="stack-lg rise-in">
          <div className="stack-sm">
            <div className="eyebrow">{t('placement.title')}</div>
            <h1 className="page-title">{t('onboard.placementTitle')}</h1>
            <p className="page-subtitle">{t('placement.intro')}</p>
          </div>
          <div className="grid grid-4">
            {SKILLS.map((s) => (
              <div key={s} className="card card-flat stack-sm">
                <span className="dot" style={{ background: `var(--c-${s})` }} />
                <strong>{t(`skill.${s}`)}</strong>
                <span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{t('exam.questions', { n: ITEMS_PER_SKILL[s] })}</span>
              </div>
            ))}
          </div>
          <p className="subtle" style={{ fontSize: 'var(--text-sm)' }}>{t('placement.disclaimer')}</p>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => setStarted(true)} autoFocus>{t('common.start')}</button>
        </div>
      </SessionFrame>
    )
  }

  if (result) return <PlacementResultView result={result} onDone={() => navigate('/', { replace: true })} />

  return (
    <SessionFrame progress={answeredCount / totalItems} count={`${answeredCount}/${totalItems}`}>
      <div className="row-between">
        <span className="stage-tag"><span className="dot" style={{ background: `var(--c-${skill})` }} /> {skill && t(`skill.${skill}`)}</span>
        <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('placement.section', { n: skillIdx + 1 })}</span>
      </div>
      {save.notice}
      {current && skill && (
        <QuestionView key={current.q.uid} q={current.q} feedback={false}
          onAnswer={r => void save.run(async () => {
            await recordAnswer(p.id, current.q, r, 'placement')
            setResponses((prev) => ({ ...prev, [skill]: [...prev[skill], { b: current.item.b, correct: r.correct, guess: current.item.guess }] }))
          })}
          onContinue={() => setCurrent(null)} />
      )}
    </SessionFrame>
  )
}

function PlacementResultView({ result, onDone }: { result: Record<Skill, PlacementSkillResult>; onDone: () => void }) {
  const t = useT()
  const summaries = SKILLS.map((s) => ({ skill: s, level: result[s].level, theta: result[s].theta }))
  const overall = overallLevel(summaries)
  const { strengths, weaknesses } = strengthsAndWeaknesses(summaries)
  const focus = weaknesses[0]
  return (
    <div className="session" style={{ justifyContent: 'center' }}>
      <div className="page page-narrow rise-in" style={{ width: '100%' }}>
        <div className="stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="eyebrow">{t('placement.result')}</div>
          <div className="display" style={{ fontSize: 88, lineHeight: 1 }}>{overall}</div>
          <div className="muted">{t(`level.${overall}`)}</div>
        </div>
        <div className="card stack">
          {SKILLS.map((s) => {
            const lv = result[s].level
            const frac = Math.max(0, Math.min(1, (result[s].theta - 0.5) / 6))
            return (
              <div key={s} className="stack-sm">
                <div className="row-between">
                  <span className="row" style={{ gap: 8 }}><span className="dot" style={{ background: `var(--c-${s})` }} />{t(`skill.${s}`)}</span>
                  <span className="row" style={{ gap: 8 }}><span className="subtle num" style={{ fontSize: 'var(--text-xs)' }}>{result[s].correct}/{result[s].answered}</span><LevelBadge level={lv} /></span>
                </div>
                <div style={{ position: 'relative' }}>
                  <div className="progress"><span style={{ width: `${frac * 100}%`, background: `var(--c-${s})` }} /></div>
                </div>
              </div>
            )
          })}
          <div className="row-between subtle num" style={{ fontSize: 10 }}>{CEFR_LEVELS.map((l: Cefr) => <span key={l}>{l}</span>)}</div>
        </div>
        <div className="grid grid-2">
          <div className="card stack-sm">
            <div className="eyebrow">{t('placement.strengths')}</div>
            {strengths.length ? strengths.map((s) => <strong key={s}>{t(`skill.${s}`)}</strong>) : <span className="muted">{t('placement.balanced')}</span>}
          </div>
          <div className="card stack-sm">
            <div className="eyebrow">{t('placement.weaknesses')}</div>
            {weaknesses.length ? weaknesses.map((s) => <strong key={s}>{t(`skill.${s}`)}</strong>) : <span className="muted">{t('placement.balanced')}</span>}
          </div>
        </div>
        <p className="muted">{t('placement.planNote', { level: result.vocabulary.level, skill: t(`skill.${focus ?? 'grammar'}`).toLowerCase() })}</p>
        <p className="subtle" style={{ fontSize: 'var(--text-sm)' }}>{t('placement.disclaimer')}</p>
        <button className="btn btn-primary btn-lg btn-block" onClick={onDone} autoFocus>{t('common.continue')}</button>
      </div>
    </div>
  )
}
