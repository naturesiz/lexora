import { useEffect, useState, useSyncExternalStore } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { useProfile, useT } from '../../state/hooks'

const motionQuery = '(prefers-reduced-motion: reduce)'
function subscribe(notify: () => void) {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const reducedMotion = () => window.matchMedia(motionQuery).matches

export function ScenePlayer({ src }: { src: string }) {
  const systemReduced = useSyncExternalStore(subscribe, reducedMotion)
  const profile = useProfile()
  return systemReduced || profile.settings.reduceMotion
    ? <img className="memory-scene" src={src} alt="" />
    : <PlayableScene src={src} />
}

function PlayableScene({ src }: { src: string }) {
  const t = useT()
  const [play, setPlay] = useState(0)
  const [image, setImage] = useState<string>()
  const [failed, setFailed] = useState(false)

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
        if (!controller.signal.aborted) setFailed(true)
      }
    })()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [src, play])

  return <>
    <img className="memory-scene" src={image ?? src} alt="" onError={() => {
      if (image) { setImage(undefined); setFailed(true) }
    }} />
    <button type="button" className="btn btn-secondary" onClick={() => {
      setFailed(false)
      setPlay(n => n + 1)
    }}>
      {image ? <RotateCcw /> : <Play />} {t(image ? 'scene.replay' : 'scene.play')}
    </button>
    {failed && <p role="status">{t('scene.failed')}</p>}
  </>
}
