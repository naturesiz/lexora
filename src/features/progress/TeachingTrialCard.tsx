import type { trialResults } from '../../engine/teachingTrial'
import { useT } from '../../state/hooks'

export function TeachingTrial({ data }: { data: ReturnType<typeof trialResults> }) {
  const t = useT()
  return <section className="card stack" aria-labelledby="teaching-trial">
    <h2 id="teaching-trial" className="section-title">{t('trial.title')}</h2>
    <p className="muted">{t('trial.rule')}</p>
    <div className="grid grid-2">
      {(['plan', 'standard'] as const).map(key => <div key={key} className="stack-sm">
        <h3 className="section-title">{t(`trial.${key}`)}</h3>
        <span className="muted">{t('trial.progress', { n: data[key].learned, total: data[key].total })}</span>
        <dl className="kv">
          {data[key].windows.map((w, i) => <div key={i} style={{ display: 'contents' }}>
            <dt>{t(`trial.w${i as 0 | 1 | 2}`)}</dt>
            <dd>{w.tested ? t('trial.recalled', { n: w.recalled, total: w.tested }) : t('trial.none')}</dd>
          </div>)}
        </dl>
      </div>)}
    </div>
  </section>
}
