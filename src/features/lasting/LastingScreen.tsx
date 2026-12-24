import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import type { Word } from '../../content/schema'
import type { WordState } from '../../db/types'
import { stopRelearn } from '../../db/repo'
import { delayedRecall, isFinished, isRelearnDue, MAX_BATCH, MIN_DELAYED, nextDay, SESSIONS, START_BATCH } from '../../engine/relearn'
import { canRelearn, relearnCandidates } from '../../engine/relearnWords'
import { dateKey } from '../../lib/date'
import { Art, DayDots } from '../../components/art'
import { ConfirmDialog, LevelBadge, PageHeader } from '../../components/ui'
import { useLang, useProfile, useT, useWords, useWordStates } from '../../state/hooks'

const SUGGESTIONS = 8
const SOURCES = [
  { label: 'Rawson & Dunlosky (2022), Current Directions in Psychological Science', url: 'https://journals.sagepub.com/doi/full/10.1177/09637214221100484' },
  { label: 'Qu et al. (2024), Heliyon', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10839596' },
]

export default function LastingScreen() {
  const t = useT()
  const p = useProfile()
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  return (
    <div className="page rise-in">
      <PageHeader title={t('lasting.title')} subtitle={t('lasting.subtitle')} />
      {words && states && <Content words={words} states={states} />}
    </div>
  )
}

function Content({ words, states }: { words: { words: Word[]; byId: Map<string, Word> }; states: Map<string, WordState> }) {
  const t = useT()
  const lang = useLang()
  const p = useProfile()
  const navigate = useNavigate()
  const today = dateKey()
  const showDay = (key: string) => new Date(key + 'T12:00:00').toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long' })
  const mine = [...states.values()].flatMap(s => {
    const word = words.byId.get(s.wordId)
    return s.relearn && word ? [{ s, r: s.relearn, word }] : []
  }).sort((a, b) => Number(isFinished(a.r)) - Number(isFinished(b.r)) || (nextDay(a.r) ?? '').localeCompare(nextDay(b.r) ?? ''))
  const due = mine.filter(x => isRelearnDue(x.s, today))
  const upcoming = mine.flatMap(x => x.s.status === 'suspended' ? [] : nextDay(x.r) ?? []).sort()[0]
  const recall = delayedRecall(mine.map(x => x.s))
  const [removing, setRemoving] = useState<Word | null>(null)

  return (
    <>
      {mine.length > 0 && (
        <section className="card card-art hero">
          <div className="card-body">
            <div className="section-head"><h2 className="section-title">{t('lasting.due')}</h2><span className="stat-value">{due.length}</span></div>
            {due.length > 0
              ? <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/session/lasting')}>{t('lasting.start', { n: due.length })}</button>
              : <p className="muted">{t('lasting.none')} {upcoming && t('lasting.next', { date: showDay(upcoming) })}</p>}
          </div>
          <Art name="lasting" />
        </section>
      )}

      <Picker words={words.words} states={states} />

      {mine.length > 0 && (
        <section className="card">
          <div className="section-head"><h2 className="section-title">{t('lasting.words')}</h2></div>
          <div className="list">
            {mine.map(({ s, r, word }) => {
              const next = nextDay(r)
              return (
                <div key={word.id} className="list-row">
                  <div className="grow stack-sm">
                    <div className="row wrap"><strong lang="en">{word.word}</strong><span className="muted">{word.tr}</span></div>
                    {r.cue && <span className="muted">{t('lasting.yourCue')}: {r.cue}</span>}
                    <DayDots done={r.sessions.length} total={SESSIONS} label={word.word} />
                    <span className="subtle">
                      {t('lasting.day', { n: r.sessions.length, total: SESSIONS })} · {isFinished(r) ? t('lasting.finished')
                        : s.status === 'suspended' ? t('lasting.paused')
                          : next && next > today ? t('lasting.next', { date: showDay(next) }) : t('lasting.due')}
                    </span>
                  </div>
                  <button className="icon-btn" aria-label={t('lasting.remove', { word: word.word })} onClick={() => setRemoving(word)}><X /></button>
                </div>
              )
            })}
          </div>
          <p className="muted">{t('lasting.result')} · {recall.total < MIN_DELAYED
            ? t('lasting.few', { n: recall.total, min: MIN_DELAYED }) : `${recall.recalled}/${recall.total}`}</p>
        </section>
      )}

      <section className="card stack">
        {mine.length === 0 && <Art name="lasting" className="art-banner" />}
        <h2 className="section-title">{t('lasting.how')}</h2>
        <ol className="lasting-steps">
          <li>{t('lasting.step1')}</li><li>{t('lasting.step2')}</li><li>{t('lasting.step3')}</li>
        </ol>
        <h2 className="section-title">{t('lasting.why')}</h2>
        <p>{t('lasting.evidence')}</p>
        <p className="muted">{t('lasting.limits')}</p>
        <div className="stack-sm">
          <span className="eyebrow">{t('lasting.sources')}</span>
          {SOURCES.map(x => <a key={x.url} className="link" lang="en" href={x.url} target="_blank" rel="noreferrer">{x.label}</a>)}
        </div>
      </section>

      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger confirmLabel={t('common.delete')}
        title={removing ? t('lasting.remove', { word: removing.word }) : ''} body={t('lasting.removeText')}
        onConfirm={() => { if (removing) void stopRelearn(p.id, removing.id) }} />
    </>
  )
}

function Picker({ words, states }: { words: Word[]; states: Map<string, WordState> }) {
  const t = useT()
  const p = useProfile()
  const navigate = useNavigate()
  const suggested = relearnCandidates(words, states, p.level.vocabulary, p.settings.focusCategories, SUGGESTIONS)
  const today = dateKey()
  const busy = [...states.values()].some(s => s.relearn?.sessions[0]?.day === today || isRelearnDue(s, today))
  // The first suggestions are selected in advance, but only once a day and when nothing waits. More words are the learner's own choice.
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [query, setQuery] = useState('')
  const picked = chosen ?? suggested.slice(0, busy ? 0 : START_BATCH).map(w => w.id)
  const q = query.trim().toLocaleLowerCase(p.settings.uiLang)
  const found = q ? words.filter(w => canRelearn(w, states.get(w.id)) &&
    (w.word.toLowerCase().startsWith(q) || w.tr.toLocaleLowerCase('tr').includes(q))).slice(0, SUGGESTIONS) : suggested
  const listed = [...words.filter(w => picked.includes(w.id) && !found.includes(w)), ...found]
  const toggle = (id: string) => {
    setChosen(picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id])
    setQuery('')
  }
  return (
    <section className="card card-pad-lg stack">
      <h2 className="section-title">{t('lasting.pick')}</h2>
      <p className="muted">{t('lasting.pickHelp', { n: MAX_BATCH })}</p>
      <input className="input" type="search" value={query} onChange={e => setQuery(e.target.value)}
        aria-label={t('lasting.search')} placeholder={t('lasting.search')} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      <div className="list" role="group" aria-label={t('lasting.pick')}>
        {listed.map(w => {
          const on = picked.includes(w.id)
          return (
            <label key={w.id} className="list-row">
              <input type="checkbox" checked={on} disabled={!on && picked.length >= MAX_BATCH} onChange={() => toggle(w.id)} />
              <span className="grow"><strong lang="en">{w.word}</strong> <span className="muted">{w.tr}</span></span>
              <LevelBadge level={w.level} />
            </label>
          )
        })}
      </div>
      <button className="btn btn-secondary btn-block" disabled={!picked.length}
        onClick={() => navigate('/session/lasting?words=' + picked.map(encodeURIComponent).join(','))}>{t('lasting.start', { n: picked.length })}</button>
    </section>
  )
}
