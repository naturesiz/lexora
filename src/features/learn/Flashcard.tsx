import { useEffect, useState } from 'react'
import type { Word } from '../../content/schema'
import { SpeakButton } from '../../components/ui'
import { useT } from '../../state/hooks'
import { WordDetails } from './WordFace'

export function Flashcard({ w, flipped, onFlip, autoPlay }: { w: Word; flipped: boolean; onFlip: () => void; autoPlay?: boolean }) {
  const t = useT()
  const [hint, setHint] = useState(false)
  useEffect(() => setHint(false), [w.id])
  return (
    <div className="flash-scene">
      <div className={`flash${flipped ? ' flipped' : ''}`} onClick={onFlip} role="button" tabIndex={0} aria-pressed={flipped}
        aria-label={flipped ? w.tr : w.word} onKeyDown={(e) => { if (e.key === 'Enter') onFlip() }}>
        <div className="flash-face flash-front" aria-hidden={flipped}>
          <div className="flash-word">{w.word}</div>
          <div className="flash-meta">
            <span>{t(`pos.${w.pos}`)}</span>
            <SpeakButton text={w.word} autoPlay={autoPlay} />
          </div>
          {w.hint && (hint
            ? <div className="flash-hint">{w.hint}</div>
            : <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setHint(true) }}>{t('common.hint')}</button>)}
          <div className="flash-tap">{t('flash.tap')}</div>
        </div>
        <div className="flash-face flash-back" aria-hidden={!flipped}>
          <div className="row-between">
            <div className="row">
              <strong style={{ fontSize: 'var(--text-lg)' }}>{w.word}</strong>
              {w.ipa && <span className="subtle num">{w.ipa}</span>}
            </div>
            <span className="badge badge-level">{w.level}</span>
          </div>
          <WordDetails w={w} />
        </div>
      </div>
    </div>
  )
}
