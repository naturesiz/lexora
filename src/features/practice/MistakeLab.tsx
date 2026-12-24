import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { content } from '../../content/study'
import { db } from '../../db/db'
import { confusions, topicWeaknesses, wordWeaknesses } from '../../engine/mistakes'
import { EmptyState, PageHeader, ProgressBar } from '../../components/ui'
import { useProfile, useT, useWords } from '../../state/hooks'

export default function MistakeLab() {
  const t = useT()
  const p = useProfile()
  const words = useWords(p.id)
  const attempts = useLiveQuery(() => db.attempts.where('profileId').equals(p.id).toArray(), [p.id])
  if (!attempts || !words) return null
  const real = attempts.filter((a) => a.context !== 'placement')
  const topics = topicWeaknesses(real)
  const ws = wordWeaknesses(real).filter((w) => w.errors >= 2).slice(0, 10)
  const conf = confusions(real).slice(0, 8)
  const nothing = !topics.length && !ws.length && !conf.length
  return (
    <div className="page rise-in">
      <PageHeader eyebrow={t('nav.practice')} title={t('practice.mistakes')} subtitle={t('practice.mistakesSub')} art="mistakes" />
      {nothing ? (
        <div className="card"><EmptyState art="done">{t('mistakes.none')}</EmptyState></div>
      ) : (
        <>
          {topics.length > 0 && (
            <section className="card">
              <div className="section-head"><h2 className="section-title">{t('mistakes.topics')}</h2></div>
              <div className="list">
                {topics.map((x) => {
                  const g = content.grammarTopics.find((tp) => tp.id === x.topic)
                  return (
                    <Link key={x.topic} to={`/session/quiz?preset=topic&topic=${x.topic}`} className="list-row list-row-link">
                      <div className="grow stack-sm" style={{ gap: 4 }}>
                        <strong>{g?.title ?? x.topic}</strong>
                        <span className="subtle" style={{ fontSize: 'var(--text-xs)' }}>{t('mistakes.accuracy', { n: Math.round(x.accuracy * 100), m: x.attempts })}</span>
                        <ProgressBar thin value={x.accuracy} color="var(--c-danger)" />
                      </div>
                      <span className="btn btn-secondary btn-sm">{t('mistakes.practise')}</span>
                    </Link>
                  )
                })}
              </div>
            </section>
          )}
          <div className="grid grid-2">
            {ws.length > 0 && (
              <section className="card">
                <div className="section-head"><h2 className="section-title">{t('mistakes.words')}</h2><Link to="/session/quiz?preset=exam&exam=mostMissed">{t('mistakes.practise')}</Link></div>
                <div className="list">
                  {ws.map((x) => {
                    const w = words.byId.get(x.wordId)
                    return w ? (
                      <Link key={x.wordId} to={`/words/${x.wordId}`} className="list-row list-row-link">
                        <strong className="grow">{w.word}</strong><span className="muted">{w.tr}</span>
                        <span className="badge badge-danger num">{x.errors}×</span><ChevronRight size={16} className="subtle" />
                      </Link>
                    ) : null
                  })}
                </div>
              </section>
            )}
            {conf.length > 0 && (
              <section className="card">
                <div className="section-head"><h2 className="section-title">{t('mistakes.confusions')}</h2></div>
                <div className="list">
                  {conf.map((c) => (
                    <div key={`${c.expected}-${c.chosen}`} className="list-row">
                      <span className="grow"><strong>{c.expected}</strong> <span className="subtle">≠</span> <span style={{ color: 'var(--c-danger)' }}>{c.chosen}</span></span>
                      <span className="badge num">{c.count}×</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  )
}
