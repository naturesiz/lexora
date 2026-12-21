import { prepareEffect } from '../../lib/effectPlayback'
import { stopSpeaking } from '../../lib/speech'
import type { SceneId } from './scenes'
import { cues, renderScene, sampleRate } from './sceneSound'
import { useEffect, useState, useRef, useSyncExternalStore } from 'react'
import { Play, RotateCcw, Volume2 } from 'lucide-react'
import { useProfile, useT } from '../../state/hooks'

const motionQuery = '(prefers-reduced-motion: reduce)'
function subscribe(notify: () => void) {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const reducedMotion = () => window.matchMedia(motionQuery).matches

export function ScenePlayer({ id }: { id: SceneId }) {
  const src = `${import.meta.env.BASE_URL}scenes/${id}.svg`
  const systemReduced = useSyncExternalStore(subscribe, reducedMotion)
  const profile = useProfile()
  return systemReduced || profile.settings.reduceMotion
    ? <img className="memory-scene" src={src} alt="" />
    : <PlayableScene id={id} src={src} />
}

function PlayableScene({ src, id }: { src: string; id: SceneId }) {
  const t = useT()
  const [play, setPlay] = useState(0)
  const [image, setImage] = useState<string>()
  const [failed, setFailed] = useState(false)

  const [soundFailed, setSoundFailed] = useState(false)
  const audio = useRef<ReturnType<typeof prepareEffect>>(undefined)
  useEffect(() => () => audio.current?.stop(), [])

  function replay(withSound: boolean) {
    audio.current?.stop()
    setSoundFailed(false)
    setFailed(false)
    if (withSound) stopSpeaking()
    audio.current = withSound ? prepareEffect(() => setSoundFailed(true)) : undefined
    setImage(undefined)
    setPlay(n => n + 1)
  }

  useEffect(() => {
    if (!play) return
    const controller = new AbortController()
    let url: string | undefined
    // Only bundled SVGs. A fresh image URL restarts the four-second animation
    // without injecting markup into the document or bypassing the offline cache.
    void (async () => {
      try {
        const response = await fetch(src, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const svg = await response.text()
        if (controller.signal.aborted) return
        if (!svg.startsWith('<svg ')) throw new Error()
        const animated = svg.replace('<svg ', '<svg class="play" ')
        url = URL.createObjectURL(new Blob([animated], { type: 'image/svg+xml' }))
        setImage(url)
      } catch {
        if (!controller.signal.aborted) {
          audio.current?.stop()
          setFailed(true)
        }
      }
    })()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [src, play])

  return <>
    <img className="memory-scene" src={image ?? src} alt="" onLoad={event => {
      if (image && event.currentTarget.src === image && audio.current) {
        audio.current.start(renderScene(id), sampleRate)
      }
    }} onError={() => {
      if (image) { audio.current?.stop(); setImage(undefined); setFailed(true) }
    }} />
    <div className="row wrap">
      <button type="button" className="btn btn-secondary" onClick={() => replay(false)}>
        {image ? <RotateCcw /> : <Play />} {t(image ? 'scene.replay' : 'scene.play')}
      </button>
      {cues[id] && <button type="button" className="btn btn-secondary" onClick={() => replay(true)}>
        <Volume2 /> {t('scene.withSound')}
      </button>}
    </div>
    {failed && <p role="status">{t('scene.failed')}</p>}
    {soundFailed && <p role="status">{t('scene.soundFailed')}</p>}
  </>
}
