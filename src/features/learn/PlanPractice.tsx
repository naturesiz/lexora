import { useState } from 'react'
import type { Word } from '../../content/schema'
import { Highlighted, SpeakButton, TrReveal } from '../../components/ui'
import type { PlanId } from '../../engine/teachingTrial'
import { shuffle } from '../../engine/random'
import { stripBraces } from '../../engine/text'
import { useProfile, useT } from '../../state/hooks'
import { planText } from './planText'
import { ScenePlayer } from './ScenePlayer'
import { sceneFor, sceneText } from './scenes'
import { SentenceBuilder } from './SentenceBuilder'
import { WordDetails, WordHeading } from './WordFace'
import './guidedPractice.css'

// Adjectives of degree are easier to place on a scale than to define. The middle position is the word.
const SCALES: Partial<Record<PlanId, string[]>> = {
  reluctant: ['reluctant-no', 'reluctant', 'reluctant-eager'],
}

type Phase = 'scene' | 'word' | 'contrast' | 'build'
interface StepProps { word: Word; plan: PlanId; next: () => void }

/** Teaching plan for one trial word. Nothing here is scored. */
export function PlanPractice({ word, plan, recap, blocked, finish }: {
  word: Word; plan: PlanId; recap?: boolean; blocked: boolean; finish: () => void
}) {
  const t = useT()
  const profile = useProfile()
  const text = planText(plan, profile.settings.uiLang)
  const scene = sceneFor(word)
  const [phase, setPhase] = useState<Phase>(recap ? 'word' : 'scene')
  const example = word.examples[0]!
  return <div className="present fade-in">
    {phase === 'scene'
      ? <h2 className="section-title">{t('plan.look')}</h2>
      : <WordHeading key={phase} w={word} focus autoPlay={phase === 'word' && profile.settings.autoPlayAudio} />}
    {(phase === 'scene' || phase === 'word') && scene && <section className="stack-sm" aria-label={t('scene.title')}>
      <ScenePlayer id={scene.id} />
      {phase === 'word' && <p>{sceneText(scene.id, profile.settings.uiLang)}</p>}
    </section>}
    {phase === 'scene' && <>
      <p className="flash-meaning">{text.look}</p>
      <button className="btn btn-primary btn-block" onClick={() => setPhase('word')}>{t('plan.show')}</button>
    </>}
    {phase === 'word' && <>
      <strong className="flash-meaning">{word.tr}</strong>
      <div className="card stack-sm">
        <strong>{t('plan.core')}</strong>
        <p>{text.core}</p>
        {scene?.cue && <>
          <p>{t('scene.sound')} · <strong>{t(scene.cue)}</strong></p>
          <p className="muted">{t('scene.note')}</p>
        </>}
      </div>
      <div className="card stack-sm">
        <strong>{t('plan.pattern')}</strong>
        <p>{text.pattern}</p>
        <div className="row">
          <p className="grow flash-example" lang="en"><Highlighted text={example} /></p>
          <SpeakButton text={stripBraces(example)} />
        </div>
        <TrReveal text={word.examplesTr?.[0]} />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => setPhase('contrast')}>{t('guide.choose')}</button>
      <details className="card stack-sm"><summary>{t('guide.more')}</summary><WordDetails w={word} /></details>
    </>}
    {phase === 'contrast' && (SCALES[plan]
      ? <Scale word={word} plan={plan} images={SCALES[plan]} next={() => setPhase('build')} />
      : <Situations word={word} plan={plan} next={() => setPhase('build')} />)}
    {phase === 'build' && <SentenceBuilder word={word} blocked={blocked} finish={finish} />}
    {(phase === 'contrast' || phase === 'build') &&
      <button className="btn btn-ghost" disabled={blocked} onClick={() => setPhase('word')}>{t('guide.back')}</button>}
  </div>
}

function Situations({ word, plan, next }: StepProps) {
  const t = useT()
  const text = planText(plan, useProfile().settings.uiLang)
  const [cases] = useState(() => shuffle([0, 1, 2, 3]))
  const [picked, setPicked] = useState<number[]>([])
  const [result, setResult] = useState<'right' | 'miss'>()
  // The first two are the situations that fit.
  const all = [...text.fits, ...text.not]
  return <>
    <h3 className="section-title">{t('plan.which', { word: word.word })}</h3>
    <p className="muted">{t('plan.pick')}</p>
    {cases.map(i => <button key={i} className="btn btn-secondary guide-choice" aria-pressed={picked.includes(i)}
      disabled={result === 'right' || (picked.length === 2 && !picked.includes(i))} onClick={() => {
        setResult(undefined)
        setPicked(picked.includes(i) ? picked.filter(x => x !== i) : [...picked, i])
      }}>{all[i]}</button>)}
    <div role="status">{result && text[result]}</div>
    {result === 'right'
      ? <button className="btn btn-primary" onClick={next}>{t('guide.start')}</button>
      : <button className="btn btn-primary" disabled={picked.length !== 2}
        onClick={() => setResult(picked.every(i => i < text.fits.length) ? 'right' : 'miss')}>{t('common.check')}</button>}
  </>
}

function Scale({ word, plan, images, next }: StepProps & { images: string[] }) {
  const t = useT()
  const text = planText(plan, useProfile().settings.uiLang)
  const [at, setAt] = useState(images.length - 1)
  const [result, setResult] = useState<'right' | 'miss'>()
  return <>
    <h3 className="section-title">{t('plan.scale', { word: word.word })}</h3>
    <img className="memory-scene" src={`${import.meta.env.BASE_URL}scenes/${images[at]}.svg`} alt="" />
    <input type="range" className="guide-scale" min={0} max={images.length - 1} step={1} value={at} disabled={result === 'right'}
      aria-label={t('plan.scaleLabel')} aria-valuetext={t('plan.scaleValue', { n: at + 1 })}
      onChange={e => { setAt(Number(e.target.value)); setResult(undefined) }} />
    <div role="status">{result && text[result]}</div>
    {result === 'right'
      ? <button className="btn btn-primary" onClick={next}>{t('guide.start')}</button>
      : <button className="btn btn-primary" onClick={() => setResult(images[at] === plan ? 'right' : 'miss')}>{t('common.check')}</button>}
  </>
}
