import { useNavigate } from 'react-router-dom'
import { CEFR_LEVELS } from '../../content/constants'
import type { Cefr } from '../../content/schema'
import { updateProfile } from '../../db/repo'
import { Art } from '../../components/art'
import { LevelBadge } from '../../components/ui'
import { useProfile, useT } from '../../state/hooks'

export function WelcomeScreen() {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const choose = async (l: Cefr) => {
    await updateProfile(p.id, { level: { overall: l, vocabulary: l, grammar: l, reading: l, listening: l } })
    navigate('/', { replace: true })
  }
  return (
    <div className="session" style={{ justifyContent: 'center' }}>
      <div className="page page-narrow rise-in" style={{ width: '100%' }}>
        <div className="stack-sm">
          <Art name="placement" className="art-banner" />
          <h1 className="page-title">{t('onboard.placementTitle')}</h1>
          <p className="page-subtitle">{t('onboard.placementBody')}</p>
        </div>
        <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/placement', { replace: true })}>{t('onboard.takeTest')}</button>
        <div className="card stack-sm">
          <span className="field-label">{t('onboard.chooseLevel')}</span>
          <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {CEFR_LEVELS.map((l) => (
              <button key={l} className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => void choose(l)}>
                <LevelBadge level={l} /> {t(`level.${l}`)}
              </button>
            ))}
          </div>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate('/', { replace: true })}>{t('onboard.skip')}</button>
      </div>
    </div>
  )
}
