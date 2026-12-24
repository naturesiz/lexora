import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { content } from '../../content'
import type { Scenario, ScenarioChoice } from '../../content/schema'
import { Cover } from '../../components/art'
import { LevelBadge, SpeakButton, TrReveal } from '../../components/ui'
import { useLang, useProfile, useT } from '../../state/hooks'
import { db } from '../../db/db'
import { useActiveTimer } from '../session/useActiveTimer'
import { uid } from '../../lib/id'
import { shuffleOptions } from '../../engine/random'
import { recallDue, scenarioMarks } from '../../engine/storyRecall'
import { stripBraces } from '../../engine/text'
import { TextList } from './TextList'
import { useKnownMarks, useTextHistory } from './textHistory'
import { RecallOffer, WordRecall } from './WordRecall'

/** Real Life Simulator: branching dialogues; the next line depends on what the learner says. */
export default function SimulatorScreen() {
  const { id } = useParams()
  const t = useT()
  const lang = useLang()
  const sc = content.scenarios.find((s) => s.id === id)
  if (sc) return <Dialogue key={sc.id} sc={sc} />
  return <TextList art="sim" items={content.scenarios} marksOf={scenarioMarks} path="/practice/sim" title={t('practice.sim')}
    subtitle={t('practice.simSub')} preview={s => (lang === 'tr' && s.settingTr) || s.setting} />
}

function Dialogue({ sc }: { sc: Scenario }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const marks = useMemo(() => scenarioMarks(sc), [sc])
  const known = useKnownMarks(marks)
  const history = useTextHistory(p.id)
  const [mode, setMode] = useState<'open' | 'talk' | 'recall'>('open')
  if (!known || !history) return null
  const offer = mode === 'open' && known.length > 0 && recallDue(history.get(sc.id), Date.now())
  return (
    <div className="page page-narrow rise-in">
      <Link to="/practice/sim" className="link">← {t('practice.sim')}</Link>
      <div className="stack-sm"><div className="row-between"><h1 className="page-title">{sc.title}</h1><LevelBadge level={sc.level} /></div><p className="muted">{(lang === 'tr' && sc.settingTr) || sc.setting}</p></div>
      {offer ? <RecallOffer count={known.length} onStart={() => setMode('recall')} onRead={() => setMode('talk')} />
        : mode === 'recall' ? <WordRecall textId={sc.id} marks={known} onDone={() => setMode('talk')} />
          : <Conversation sc={sc} recall={known.length} onStart={() => setMode('talk')} onRecall={() => { setMode('recall'); window.scrollTo(0, 0) }} />}
    </div>
  )
}

interface Turn { speaker: string; line: string; lineTr?: string; reply?: ScenarioChoice }

function Conversation({ sc, recall, onStart, onRecall }: { sc: Scenario; recall: number; onStart: () => void; onRecall: () => void }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const [nodeId, setNodeId] = useState(sc.start)
  const [turns, setTurns] = useState<Turn[]>([])
  const timer = useActiveTimer(`${sc.id}:${nodeId}:${turns.length}`)
  const node = sc.nodes[nodeId]
  // The packs often list the natural reply first.
  const choices = useMemo(() => shuffleOptions(node?.choices ?? []), [node])
  const choose = (c: ScenarioChoice) => {
    if (!node) return
    onStart()
    setTurns((x) => [...x, { speaker: node.speaker, line: node.line, lineTr: node.lineTr, reply: c }])
    setNodeId(c.next)
    const now = Date.now()
    const { ms, interrupted } = timer.current.read(performance.now())
    void db.attempts.add({ id: uid(), profileId: p.id, at: now, kind: 'scenario', skill: 'reading', itemId: `${sc.id}:${nodeId}`, correct: c.quality !== 'awkward', ms: Math.round(ms), unassisted: !interrupted, context: 'practice', updatedAt: now })
  }
  const ended = !node || node.choices.length === 0
  const replies = turns.map((x) => x.reply).filter((r): r is ScenarioChoice => !!r)
  const qColor = { great: 'var(--c-success)', ok: 'var(--c-warning)', awkward: 'var(--c-danger)' }
  return (
    <>
      <Cover id={sc.id} className="art-banner" />
      <div className="stack">
        {turns.map((turn, i) => (
          <div key={i} className="stack-sm">
            <Bubble speaker={turn.speaker} line={turn.line} tr={turn.lineTr} />
            {turn.reply && (
              <div className="stack-sm" style={{ alignItems: 'flex-end' }}>
                <div className="card" style={{ background: 'var(--c-ink)', color: 'var(--c-text-inverse)', borderColor: 'transparent', maxWidth: '85%', padding: '12px 16px' }}>{stripBraces(turn.reply.text)}</div>
                <div style={{ fontSize: 'var(--text-xs)', maxWidth: '85%', textAlign: 'right' }}>
                  <b style={{ color: qColor[turn.reply.quality] }}>{t(`sim.${turn.reply.quality}`)}</b> · <span className="muted">{(lang === 'tr' && turn.reply.feedbackTr) || turn.reply.feedback}</span>
                </div>
              </div>
            )}
          </div>
        ))}
        {node && <Bubble speaker={node.speaker} line={node.line} tr={node.lineTr} autoPlay />}
      </div>
      {!ended && node ? (
        <div className="options">
          {choices.map((c) => <button key={c.text} className="option" onClick={() => choose(c)}>{stripBraces(c.text)}</button>)}
        </div>
      ) : (
        <div className="card stack-sm" style={{ textAlign: 'center' }}>
          <strong>{t('sim.end')}</strong>
          <span className="muted">{t('sim.score', { n: replies.filter((r) => r.quality === 'great').length, m: replies.length })}</span>
          {recall > 0 && <button className="btn btn-primary" onClick={onRecall}>{t('recall.start', { n: recall })}</button>}
          <button className="btn btn-secondary" onClick={() => { setTurns([]); setNodeId(sc.start) }}><RotateCcw /> {t('sim.restart')}</button>
        </div>
      )}
    </>
  )
}

function Bubble({ speaker, line, tr, autoPlay }: { speaker: string; line: string; tr?: string; autoPlay?: boolean }) {
  return (
    <div className="stack-sm" style={{ alignItems: 'flex-start' }}>
      <span lang="en" className="eyebrow">{speaker}</span>
      <div className="row" style={{ alignItems: 'flex-start', maxWidth: '90%' }}>
        <div className="card" style={{ padding: '12px 16px', fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>{stripBraces(line)}</div>
        <SpeakButton text={stripBraces(line)} autoPlay={autoPlay} />
      </div>
      <TrReveal text={tr} />
    </div>
  )
}
