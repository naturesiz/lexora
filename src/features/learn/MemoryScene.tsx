import { ScenePlayer } from './ScenePlayer'
import { sceneFor } from './scenes'
import { useState } from 'react'
import { SpeakButton } from '../../components/ui'
import type { Word } from '../../content/schema'
import { useT } from '../../state/hooks'

export function MemoryScene({ word }: { word: Word }) {
  const t = useT()
  const [shown, setShown] = useState(true)
  const scene = sceneFor(word)
  if (!scene) return null
  return (
    <section className="card card-pad-lg stack-sm" aria-label={t('scene.title')}>
      <div className="row-between">
        <strong>{t('scene.title')}</strong>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={shown}
          onClick={() => setShown(!shown)}>{t(shown ? 'scene.hide' : 'scene.show')}</button>
      </div>
      {shown && <>
        <ScenePlayer key={scene.id} src={`${import.meta.env.BASE_URL}scenes/${scene.id}.svg`} />
        <div className="row-between">
          <strong>{word.word} · {word.tr}</strong>
          <SpeakButton text={word.word} label={t('scene.listen')} />
        </div>
        {scene.cue && <div>{t('scene.sound')} · <strong>{t(scene.cue)}</strong></div>}
        <p>{t(`scene.${scene.id}`)}</p>
        {scene.cue && <p className="muted">{t('scene.note')}</p>}
      </>}
    </section>
  )
}
