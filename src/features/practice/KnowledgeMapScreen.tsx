import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { content } from '../../content/study'
import { CATEGORIES, CEFR_LEVELS } from '../../content/constants'
import { db } from '../../db/db'
import { learningScore } from '../../engine/learningScore'
import { CategoryIcon } from '../../components/CategoryIcon'
import { PageHeader } from '../../components/ui'
import { useProfile, useT, useWordStates, useWords } from '../../state/hooks'

/** Knowledge Map: categories × CEFR levels (vocabulary) and grammar topics, coloured by mastery. */
export default function KnowledgeMapScreen() {
  const t = useT()
  const p = useProfile()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  const attempts = useLiveQuery(() => db.attempts.where('[profileId+skill]').equals([p.id, 'grammar']).toArray(), [p.id])
  if (!words || !states || !attempts) return null
  const now = Date.now()
  const cell = (score: number | null) => score == null
    ? { className: 'kmap-cell empty-cell', style: {} }
    : { className: 'kmap-cell', style: { background: score >= 60 ? `color-mix(in srgb, var(--c-success) ${30 + score * 0.6}%, var(--c-surface))` : score >= 35 ? 'color-mix(in srgb, var(--c-warning) 45%, var(--c-surface))' : 'color-mix(in srgb, var(--c-danger) 40%, var(--c-surface))', color: score >= 60 ? '#fff' : 'var(--c-text)' } }

  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.map')} subtitle={t('map.legend')} art="map" />
      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('skill.vocabulary')}</h2></div>
        <div className="kmap" style={{ gridTemplateColumns: `minmax(120px, 1.9fr) repeat(${CEFR_LEVELS.length}, 1fr)` }}>
          <span />
          {CEFR_LEVELS.map((l) => <span key={l} className="kmap-head">{l}</span>)}
          {CATEGORIES.filter((c) => c !== 'grammar').map((c) => (
            <Row key={c} label={<><CategoryIcon category={c} />{t(`cat.${c}`)}</>}>
              {CEFR_LEVELS.map((l) => {
                const ws = words.words.filter((w) => w.level === l && w.categories.includes(c))
                const studied = ws.map((w) => states.get(w.id)).filter((s) => s && (s.card || s.dna.recognition.n > 0))
                const score = studied.length ? Math.round(studied.reduce((a, s) => a + learningScore(s!, now).score, 0) / studied.length) : null
                const props = cell(score)
                return ws.length === 0 ? <span key={l} /> : (
                  <Link key={l} to={`/words?cat=${c}&level=${l}`} className={props.className} style={props.style} title={`${studied.length}/${ws.length}`}>
                    {score == null ? '·' : score}
                  </Link>
                )
              })}
            </Row>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="section-head"><h2 className="section-title">{t('skill.grammar')}</h2></div>
        <div className="kmap" style={{ gridTemplateColumns: 'minmax(160px, 1fr) 80px' }}>
          {content.grammarTopics.map((g) => {
            const xs = attempts.filter((a) => a.topic === g.id && a.context !== 'placement')
            const score = xs.length >= 2 ? Math.round((xs.filter((a) => a.correct).length / xs.length) * 100) : null
            const props = cell(score)
            return (
              <Row key={g.id} label={`${g.level} · ${g.title}`}>
                <Link to={`/session/quiz?preset=topic&topic=${g.id}`} className={props.className} style={props.style}>{score == null ? t('map.unstudied') : `${score}%`}</Link>
              </Row>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <><span className="kmap-row-label">{label}</span>{children}</>
}
