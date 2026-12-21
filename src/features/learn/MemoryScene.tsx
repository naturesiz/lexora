import { useState } from 'react'
import { SpeakButton } from '../../components/ui'
import type { Word } from '../../content/schema'
import { useT } from '../../state/hooks'

// Explicit allowlist. Never build an asset path from a personal word or imported content.
const scenes = [
  { id: 'dungeon', cue: 'scene.knock' },
  { id: 'cheap', cue: 'scene.chip' },
  { id: 'buy', cue: 'scene.man' },
  { id: 'morning', cue: null },
] as const

export function MemoryScene({ word }: { word: Word }) {
  const t = useT()
  const [shown, setShown] = useState(true)
  const scene = scenes.find(s => s.id === word.id && s.id === word.word)
  if (!scene) return null
  return (
    <section className="card card-pad-lg stack-sm" aria-label={t('scene.title')}>
      <div className="row-between">
        <strong>{t('scene.title')}</strong>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={shown}
          onClick={() => setShown(!shown)}>{t(shown ? 'scene.hide' : 'scene.show')}</button>
      </div>
      {shown && <>
        <img className="memory-scene" src={`${import.meta.env.BASE_URL}scenes/${scene.id}.svg`} alt="" />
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
