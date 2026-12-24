import type { Word } from '../../content/schema'
import { Highlighted, SpeakButton, TrReveal } from '../../components/ui'
import { useT } from '../../state/hooks'

/** Full word details (flashcard back, presentation step, word page). Only the word page shows every example. */
export function WordDetails({ w, compact, all }: { w: Word; compact?: boolean; all?: boolean }) {
  const t = useT()
  return (
    <div className="stack">
      <div className="stack-sm">
        <div className="flash-meaning">{w.tr}</div>
        <div className="flash-def">{w.definition}</div>
      </div>
      {w.examples.length > 0 && (
        <div className="flash-section">
          <div className="eyebrow">{t('flash.examples')}</div>
          {w.examples.slice(0, all ? undefined : compact ? 1 : 3).map((e, i) => (
            <div key={e} className="row" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <p className="flash-example"><Highlighted text={e} /></p>
                <TrReveal text={w.examplesTr?.[i]} />
              </div>
              <SpeakButton text={e.replace(/[{}]/g, '')} />
            </div>
          ))}
        </div>
      )}
      {!compact && (
        <dl className="kv">
          {w.synonyms.length > 0 && <><dt>{t('flash.synonyms')}</dt><dd>{w.synonyms.join(', ')}</dd></>}
          {w.antonyms.length > 0 && <><dt>{t('flash.antonyms')}</dt><dd>{w.antonyms.join(', ')}</dd></>}
          {w.family.length > 0 && <><dt>{t('flash.family')}</dt><dd>{w.family.join(' · ')}</dd></>}
          {w.collocations.length > 0 && <><dt>{t('flash.collocations')}</dt><dd>{w.collocations.join(' · ')}</dd></>}
        </dl>
      )}
    </div>
  )
}

function startAtHeading(node: HTMLHeadingElement | null) {
  if (!node) return
  node.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}

export function WordHeading({ w, autoPlay, focus }: { w: Word; autoPlay?: boolean; focus?: boolean }) {
  const t = useT()
  return (
    <div className="stack-sm">
      <div className="row">
        <h2 className="present-word" tabIndex={focus ? -1 : undefined} ref={focus ? startAtHeading : undefined}>{w.word}</h2>
        <SpeakButton text={w.word} autoPlay={autoPlay} />
      </div>
      <div className="flash-meta">
        <span>{t(`pos.${w.pos}`)}</span>
        {w.ipa && <span className="num">{w.ipa}</span>}
        <span className="badge badge-level">{w.level}</span>
      </div>
    </div>
  )
}
