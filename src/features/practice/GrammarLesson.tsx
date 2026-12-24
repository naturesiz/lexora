import type { GrammarTopic } from '../../content/schema'
import { useLang, useT } from '../../state/hooks'

export function GrammarLesson({ topic }: { topic: GrammarTopic }) {
  const t = useT()
  const lang = useLang()
  return (
    <div className="stack rise-in">
      <div className="eyebrow">{t('mistakes.lesson')} · {topic.level}</div>
      <h1 className="page-title">{topic.title}</h1>
      {lang === 'tr' && <div className="muted">{topic.titleTr}</div>}
      <p style={{ fontSize: 'var(--text-lg)' }}>{topic.summary}</p>
      {lang === 'tr' && topic.summaryTr && <p className="muted">{topic.summaryTr}</p>}
      <div className="card stack-sm">
        {topic.rules.map((r) => <div key={r} className="row" style={{ alignItems: 'flex-start' }}><span className="dot" style={{ background: 'var(--c-accent)', marginTop: 9 }} /><span>{r}</span></div>)}
      </div>
      <div className="stack-sm">
        {topic.examples.map((e) => <p key={e} className="flash-example">{e}</p>)}
      </div>
    </div>
  )
}
