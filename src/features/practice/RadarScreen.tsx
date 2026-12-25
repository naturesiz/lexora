import { useNavigate } from 'react-router-dom'
import { memoryRadar, radarSummary } from '../../engine/memoryRadar'
import { MemoryRadarViz } from '../../components/charts'
import { EmptyState, PageHeader } from '../../components/ui'
import { useProfile, useT, useWordStates, useWords } from '../../state/hooks'

export default function RadarScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  if (!words || !states) return null
  const pts = memoryRadar([...states.values()])
  const sum = radarSummary(pts)
  const atRisk = pts.filter((x) => x.zone !== 'safe')
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.radar')} subtitle={t('radar.explain')} art={pts.length ? 'radar' : undefined}
        actions={atRisk.length ? <button className="btn btn-primary" onClick={() => navigate('/session/review?source=radar')}>{t('radar.rescue', { n: Math.min(12, atRisk.length) })}</button> : undefined} />
      {pts.length === 0 ? (
        <div className="card"><EmptyState art="radar">{t('today.radarEmpty')}</EmptyState></div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
          <section className="card stack">
            <MemoryRadarViz size={320} ariaLabel={t('practice.radar')} points={pts.map((x) => ({ id: x.wordId, label: words.byId.get(x.wordId)?.word ?? x.wordId, r: x.r }))} onSelect={(id) => navigate(`/words/${id}`)} />
            <div className="row" style={{ justifyContent: 'center', gap: 'var(--space-5)' }}>
              <span className="row" style={{ gap: 6 }}><i className="dot" style={{ background: 'var(--c-success)' }} />{t('radar.safe')} <b className="num">{sum.safe}</b></span>
              <span className="row" style={{ gap: 6 }}><i className="dot" style={{ background: 'var(--c-warning)' }} />{t('radar.fading')} <b className="num">{sum.fading}</b></span>
              <span className="row" style={{ gap: 6 }}><i className="dot" style={{ background: 'var(--c-danger)' }} />{t('radar.critical')} <b className="num">{sum.critical}</b></span>
            </div>
          </section>
          <section className="card">
            <div className="list">
              {pts.slice(0, 30).map((x) => {
                const w = words.byId.get(x.wordId)
                const color = x.zone === 'safe' ? 'var(--c-success)' : x.zone === 'fading' ? 'var(--c-warning)' : 'var(--c-danger)'
                return w ? (
                  <button key={x.wordId} className="list-row list-row-link" style={{ border: 0, background: 'none', width: '100%', textAlign: 'left' }} onClick={() => navigate(`/words/${x.wordId}`)}>
                    <i className="dot" style={{ background: color }} />
                    <strong style={{ flex: 'none' }}>{w.word}</strong>
                    <span className="muted grow" style={{ fontSize: 'var(--text-sm)', textAlign: 'right' }}>{w.tr}</span>
                    <span className="num" style={{ width: 44, textAlign: 'right', fontSize: 'var(--text-sm)' }}>{Math.round(x.r * 100)}%</span>
                  </button>
                ) : null
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
