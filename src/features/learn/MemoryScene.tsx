import { ScenePlayer } from './ScenePlayer'
import { sceneFor, sceneText } from './scenes'
import { useState } from 'react'
import { SpeakButton } from '../../components/ui'
import type { Word } from '../../content/schema'
import { useLang, useT } from '../../state/hooks'

export function MemoryScene({ word }: { word: Word }) {
  const t = useT()
  const lang = useLang()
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
        <ScenePlayer key={scene.id} id={scene.id} />
        <div className="row-between">
          <strong>{word.word} · {word.tr}</strong>
          <SpeakButton text={word.word} label={t('scene.listen')} />
        </div>
        {scene.cue && <div>{t('scene.sound')} · <strong>{t(scene.cue)}</strong></div>}
        <p>{sceneText(scene.id, lang)}</p>
        {scene.cue && <p className="muted">{t('scene.note')}</p>}
      </>}
    </section>
  )
}
