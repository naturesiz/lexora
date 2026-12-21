import { useState } from 'react'
import type { Word } from '../../content/schema'
import { Highlighted, SpeakButton, TrReveal } from '../../components/ui'
import { stripBraces } from '../../engine/text'
import { useT } from '../../state/hooks'
import { checkOrder, examplePieces, tileOrder } from './teachingCues'

/** Rebuild the first example. The order is judged only when every piece is placed. */
export function SentenceBuilder({ word, blocked, finish }: { word: Word; blocked: boolean; finish: () => void }) {
  const t = useT()
  const { pieces, sentence } = examplePieces(word)
  const [tiles] = useState(() => tileOrder(pieces))
  const [used, setUsed] = useState<number[]>([])
  const [check, setCheck] = useState<ReturnType<typeof checkOrder>>()
  const [reveal, setReveal] = useState(false)
  const complete = check !== undefined && check.verdict !== 'wrong'
  const example = sentence ?? word.word
  return <>
    <div className="row-between">
      <h3 className="section-title">{t(sentence ? 'guide.order' : 'guide.buildWord')}</h3>
      <SpeakButton text={stripBraces(example)} />
    </div>
    {sentence && <TrReveal text={word.examplesTr?.[0]} />}
    <div className="tokens tokens-answer" lang="en" aria-live="polite">
      {complete ? <p className="flash-example"><Highlighted text={example} /></p>
        : used.map(i => <button className="token" key={i} onClick={() => {
          setCheck(undefined)
          setUsed(used.filter(x => x !== i))
        }}>{pieces[i]}</button>)}
    </div>
    {!complete && <>
      <div className="tokens" lang="en">
        {tiles.filter(i => !used.includes(i)).map(i => <button className="token" key={i} onClick={() => {
          setCheck(undefined)
          setUsed([...used, i])
        }}>{pieces[i]}</button>)}
      </div>
      <button className="btn btn-primary" disabled={used.length < pieces.length} onClick={() => {
        const next = checkOrder(used.map(i => pieces[i]!), pieces, sentence)
        setCheck(next)
        if (next.verdict === 'wrong') setUsed(used.slice(0, next.kept))
      }}>{t('common.check')}</button>
      <button className="btn btn-secondary" aria-expanded={reveal} onClick={() => setReveal(!reveal)}>
        {t(reveal ? 'guide.hide' : 'guide.show')}
      </button>
      {reveal && <p className="flash-example" lang="en"><Highlighted text={example} /></p>}
    </>}
    <div role="status">{check && (check.verdict === 'example' ? t('guide.ready') : check.verdict === 'other' ? t('guide.other')
      : check.kept ? t('guide.kept', { n: check.kept }) : t('guide.retry'))}</div>
    {complete && <button className="btn btn-primary" disabled={blocked} onClick={finish}>{t('guide.next')}</button>}
  </>
}
