import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { content } from '../../content'
import type { Scenario, ScenarioChoice } from '../../content/schema'
import { LevelBadge, PageHeader, SpeakButton } from '../../components/ui'
import { useProfile, useT } from '../../state/hooks'
import { db } from '../../db/db'
import { useActiveTimer } from '../session/useActiveTimer'
import { uid } from '../../lib/id'

/** Real Life Simulator: branching dialogues; the next line depends on what the learner says. */
export default function SimulatorScreen() {
  const { id } = useParams()
  const t = useT()
  const sc = content.scenarios.find((s) => s.id === id)
  if (sc) return <Conversation sc={sc} />
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.sim')} subtitle={t('practice.simSub')} />
      <div className="grid grid-2">
        {content.scenarios.map((s) => (
          <Link key={s.id} to={`/practice/sim/${s.id}`} className="card card-interactive stack-sm">
            <div className="row-between"><LevelBadge level={s.level} /><ChevronRight size={16} className="subtle" /></div>
            <h2 className="section-title" style={{ fontSize: 'var(--text-lg)' }}>{s.title}</h2>
            <p className="muted" style={{ fontSize: 'var(--text-sm)' }}>{s.setting}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}

interface Turn { speaker: string; line: string; reply?: ScenarioChoice }

function Conversation({ sc }: { sc: Scenario }) {
  const t = useT()
  const p = useProfile()
  const [nodeId, setNodeId] = useState(sc.start)
  const [turns, setTurns] = useState<Turn[]>([])
  const timer = useActiveTimer(`${sc.id}:${nodeId}:${turns.length}`)
  const node = sc.nodes[nodeId]
  const choose = (c: ScenarioChoice) => {
    if (!node) return
    setTurns((x) => [...x, { speaker: node.speaker, line: node.line, reply: c }])
    setNodeId(c.next)
    const now = Date.now()
    const { ms, interrupted } = timer.current.read(performance.now())
    void db.attempts.add({ id: uid(), profileId: p.id, at: now, kind: 'scenario', skill: 'reading', itemId: `${sc.id}:${nodeId}`, correct: c.quality !== 'awkward', ms: Math.round(ms), unassisted: !interrupted, context: 'practice', updatedAt: now })
  }
  const ended = !node || node.choices.length === 0
  const replies = turns.map((x) => x.reply).filter((r): r is ScenarioChoice => !!r)
  const qColor = { great: 'var(--c-success)', ok: 'var(--c-warning)', awkward: 'var(--c-danger)' }
  return (
    <div className="page page-narrow rise-in">
      <Link to="/practice/sim" className="link">← {t('practice.sim')}</Link>
      <div className="stack-sm"><div className="row-between"><h1 className="page-title">{sc.title}</h1><LevelBadge level={sc.level} /></div><p className="muted">{sc.setting}</p></div>
      <div className="stack">
        {turns.map((turn, i) => (
          <div key={i} className="stack-sm">
            <Bubble speaker={turn.speaker} line={turn.line} />
            {turn.reply && (
              <div className="stack-sm" style={{ alignItems: 'flex-end' }}>
                <div className="card" style={{ background: 'var(--c-ink)', color: 'var(--c-text-inverse)', borderColor: 'transparent', maxWidth: '85%', padding: '12px 16px' }}>{turn.reply.text}</div>
                <div style={{ fontSize: 'var(--text-xs)', maxWidth: '85%', textAlign: 'right' }}>
                  <b style={{ color: qColor[turn.reply.quality] }}>{t(`sim.${turn.reply.quality}`)}</b> · <span className="muted">{turn.reply.feedback}</span>
                </div>
              </div>
            )}
          </div>
        ))}
        {node && <Bubble speaker={node.speaker} line={node.line} autoPlay />}
      </div>
      {!ended && node ? (
        <div className="options">
          {node.choices.map((c) => <button key={c.text} className="option" onClick={() => choose(c)}>{c.text}</button>)}
        </div>
      ) : (
        <div className="card stack-sm" style={{ textAlign: 'center' }}>
          <strong>{t('sim.end')}</strong>
          <span className="muted">{t('sim.score', { n: replies.filter((r) => r.quality === 'great').length, m: replies.length })}</span>
          <button className="btn btn-secondary" onClick={() => { setTurns([]); setNodeId(sc.start) }}><RotateCcw /> {t('sim.restart')}</button>
        </div>
      )}
    </div>
  )
}

function Bubble({ speaker, line, autoPlay }: { speaker: string; line: string; autoPlay?: boolean }) {
  return (
    <div className="stack-sm" style={{ alignItems: 'flex-start' }}>
      <span className="eyebrow">{speaker}</span>
      <div className="row" style={{ alignItems: 'flex-start', maxWidth: '90%' }}>
        <div className="card" style={{ padding: '12px 16px', fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>{line}</div>
        <SpeakButton text={line} autoPlay={autoPlay} />
      </div>
    </div>
  )
}
