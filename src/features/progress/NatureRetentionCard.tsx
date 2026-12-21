import { useT } from '../../state/hooks'
import { MIN } from './analytics'
import type { natureRetention } from './natureRetention'

export function NatureRetention({ data }: { data: ReturnType<typeof natureRetention> }) {
  const t = useT()
  return (
    <section className="card stack" aria-labelledby="nature-retention">
      <h2 id="nature-retention" className="section-title">{t('retention.title')}</h2>
      <p className="muted">{t('retention.rule', { n: MIN.retention })}</p>
      <div className="grid grid-2">
        {(['day1', 'day7'] as const).map(key => {
          const row = data[key]
          return <div key={key} className="stack-sm">
            <h3 className="section-title">{t(`retention.${key}`)}</h3>
            <strong>{row.typed ? t('retention.written', { n: row.independent, total: row.typed }) : t('retention.empty')}
              {row.rate !== null && ' · ' + Math.round(row.rate * 100) + '%'}</strong>
            <span className="muted">{t('retention.support', { hints: row.hints, other: row.other })}</span>
          </div>
        })}
      </div>
      {data.paired > 0 && <p>{t('retention.paired', { n: data.paired, before: data.before, after: data.after })}</p>}
    </section>
  )
}
