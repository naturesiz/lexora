import { useState } from 'react'
import { BellOff, CheckCheck, MessageCircle, Moon, Wifi } from 'lucide-react'
import type { Word } from '../../content/schema'
import { Highlighted, SpeakButton, TrReveal } from '../../components/ui'
import { useProfile, useT } from '../../state/hooks'
import { memoryLink } from '../../engine/naturePractice'
import { shuffleOptions } from '../../engine/random'
import { stripBraces } from '../../engine/text'
import { MemoryScene } from './MemoryScene'
import { WordDetails, WordHeading } from './WordFace'
import { checkOrder, examplePieces, teachingCues, tileOrder } from './teachingCues'
import './guidedPractice.css'

function Intention() {
  const t = useT()
  return <div className="stack-sm">
    <div className="guide-pair">
      {[false, true].map(read => <div className="guide-case stack-sm" key={String(read)}>
        <div className="guide-phone" aria-hidden="true">
          <div className="row-between"><Wifi />{read ? <BellOff /> : <Moon />}</div>
          <div className="guide-bubble"><MessageCircle />{read ? <CheckCheck /> : <span className="guide-dot" />}</div>
        </div>
        <strong>{t(read ? 'guide.intent' : 'guide.accident')}</strong>
      </div>)}
    </div>
    <p>{t('guide.compare')}</p>
  </div>
}

export function GuidedPractice({ word, blocked, finish }: { word: Word; blocked: boolean; finish: () => void }) {
  const t = useT()
  const profile = useProfile()
  const { frames, contrasts } = teachingCues(word, profile.settings.uiLang)
  const { pieces, sentence } = examplePieces(word)
  const link = memoryLink(word)
  const [phase, setPhase] = useState<'see' | 'contrast' | 'build'>('see')
  const [options] = useState(() => shuffleOptions([0, 1]))
  const [tiles] = useState(() => tileOrder(pieces))
  const [used, setUsed] = useState<number[]>([])
  const [chosen, setChosen] = useState<number>()
  const [check, setCheck] = useState<ReturnType<typeof checkOrder>>()
  const [reveal, setReveal] = useState(false)
  const complete = check !== undefined && check.verdict !== 'wrong'
  const example = sentence ?? word.word
  function move(next: typeof phase) {
    setPhase(next)
    setChosen(undefined)
    setUsed([])
    setReveal(false)
    setCheck(undefined)
  }
  return <div className="present fade-in">
    <WordHeading key={phase} w={word} focus autoPlay={phase === 'see' && profile.settings.autoPlayAudio} />
    {phase === 'see' && <>
      <MemoryScene word={word} />
      <strong className="flash-meaning">{word.tr}</strong>
      {frames.length > 0 && <section className="stack-sm" aria-label={t('guide.view')}>
        <div className="guide-strip">
          {frames.map((frame, i) => {
            const split = frame.indexOf(' ')
            return <div className="guide-frame" key={i}>
              <span aria-hidden="true">{frame.slice(0, split)}</span>
              <strong>{frame.slice(split + 1)}</strong>
            </div>
          })}
        </div>
        {word.id === 'deliberately' && <Intention />}
      </section>}
      <div className="card stack-sm">
        <strong>{t('nature.link')}</strong>
        <div>{t(`nature.${link.kind}`, { text: link.text })}</div>
        <div className="row">
          <p className="grow flash-example" lang="en"><Highlighted text={example} /></p>
          <SpeakButton text={stripBraces(example)} />
        </div>
        <TrReveal text={word.examplesTr?.[0]} />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => move(contrasts.length ? 'contrast' : 'build')}>
        {t(contrasts.length ? 'guide.choose' : 'guide.start')}
      </button>
      <details className="card stack-sm"><summary>{t('guide.more')}</summary><WordDetails w={word} /></details>
    </>}
    {phase === 'contrast' && <>
      <h3 className="section-title">{t('guide.which', { word: word.word })}</h3>
      {options.map(i => <button className="btn btn-secondary guide-choice" key={i} disabled={chosen === 0}
        aria-pressed={i === chosen} onClick={() => setChosen(i)}>{contrasts[i]}</button>)}
      <div role="status">{chosen !== undefined && t(chosen === 0 ? 'guide.right' : 'guide.miss')}</div>
      {chosen === 0 && <button className="btn btn-primary" onClick={() => move('build')}>{t('guide.start')}</button>}
    </>}
    {phase === 'build' && <>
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
    </>}
    {phase !== 'see' && <button className="btn btn-ghost" disabled={blocked} onClick={() => move('see')}>{t('guide.back')}</button>}
  </div>
}
