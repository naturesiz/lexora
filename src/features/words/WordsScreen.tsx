import { sceneFor, sceneThumb } from '../learn/scenes'
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Download, Plus, Search, Star, Upload } from 'lucide-react'
import { CATEGORIES, CEFR_LEVELS, POS } from '../../content/constants'
import type { Category, Cefr, Word } from '../../content/schema'
import type { WordState } from '../../db/types'
import { addCustomWord, addCustomWords } from '../../db/repo'
import { learningScore } from '../../engine/learningScore'
import { SceneThumb } from '../../components/art'
import { Dialog, LevelBadge, PageHeader, EmptyState } from '../../components/ui'
import { useApp } from '../../state/app'
import { useProfile, useT, useWordStates, useWords } from '../../state/hooks'
import { wordsToJson } from './wordExport'
import { downloadText } from '../../lib/download'
import { normalizeAnswer } from '../../engine/text'
import { type ImportIssue, readWordRows, wordsToCsv } from './wordImport'

const PAGE_SIZE = 300
const FIRST_ROWS = 30

type Filter = 'scenes' | 'all' | 'favorites' | 'mine' | 'learning'

/** The list as the learner left it, for the way back from a word. */
let left: { visit: string; q: string; filter: Filter; limit: number } | undefined

export default function WordsScreen() {
  const t = useT()
  const p = useProfile()
  const toast = useApp((s) => s.toast)
  const words = useWords(p.id)
  const states = useWordStates(p.id)
  const [params, setParams] = useSearchParams()
  const visit = p.id + useLocation().key
  const [before] = useState(() => left?.visit === visit ? left : undefined)
  const [typed, setTyped] = useState(before?.q ?? '')
  // Typing stays fluent while the list follows.
  const q = useDeferredValue(typed)
  const [otherFilter, setFilter] = useState<Filter>(before?.filter ?? 'all')
  const [issues, setIssues] = useState<ImportIssue[]>([])
  const [importing, setImporting] = useState(false)
  const [adding, setAdding] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const level = (params.get('level') as Cefr | null) ?? null
  const cat = (params.get('cat') as Category | null) ?? null
  const setParam = (k: string, v: string | null) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }) }

  const filter = params.get('scenes') === '1' ? 'scenes' : otherFilter
  const key = JSON.stringify([p.id, q, filter, level, cat])
  const [page, setPage] = useState({ key, limit: before?.limit ?? PAGE_SIZE })
  if (page.key !== key) setPage({ key, limit: PAGE_SIZE })
  const limit = page.limit
  useEffect(() => { left = { visit, q, filter: otherFilter, limit } }, [visit, q, otherFilter, limit])

  const list = useMemo(() => {
    if (!words || !states) return []
    const nq = normalizeAnswer(q)
    return words.words.filter((w) => {
      if (filter === 'scenes' && !sceneFor(w)) return false
      if (level && w.level !== level) return false
      if (cat && !w.categories.includes(cat)) return false
      const s = states.get(w.id)
      if (filter === 'favorites' && !s?.favorite) return false
      if (filter === 'mine' && !w.id.startsWith('u-')) return false
      if (filter === 'learning' && !s?.introducedAt) return false
      if (nq && !normalizeAnswer(w.word).includes(nq) && !w.tr.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr').trim())) return false
      return true
    })
  }, [words, states, q, filter, level, cat])

  if (!words || !states) return null

  const onImport = async (file: File) => {
    setImporting(true)
    setIssues([])
    try {
      const { words: batch, rejected, issues } = readWordRows(await file.text())
      setIssues(issues)
      if (!batch.length) { toast(t('words.noValidRows')); return }
      await addCustomWords(p.id, batch)
      toast(t('words.imported', { n: batch.length, rejected }))
    } catch {
      toast(t('words.importFailed'))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="page rise-in">
      <PageHeader title={t('words.title')} subtitle={t('words.subtitle')} art="words" actions={<>
        <button className="btn btn-secondary btn-sm" disabled={importing} onClick={() => fileRef.current?.click()} title={t('words.importHelp')}><Upload /> {t('words.import')}</button>
        <button className="btn btn-secondary btn-sm" onClick={() => downloadText('lexora-words.csv', wordsToCsv(list), 'text/csv')}><Download /> CSV</button>
        <button className="btn btn-secondary btn-sm" onClick={async () => {
          try { downloadText('lexora-words.json', await wordsToJson(p.id, list)) }
          catch { toast(t('error.title')) }
        }}><Download /> JSON</button>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Plus /> {t('words.add')}</button>
      </>} />
      <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" hidden onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f && window.confirm(t('words.importScope'))) void onImport(f)
      }} />

      {issues.length > 0 && (
        <details>
          <summary>{t('words.rejections', { n: issues.length })}</summary>
          <p style={{ whiteSpace: 'pre-line' }}>
            {issues.map(({ record, reason }) => t(`words.reject.${reason}`, { record })).join('\n')}
          </p>
        </details>
      )}

      <div className="stack-sm">
        <div className="row" style={{ position: 'relative' }}>
          <Search size={18} className="subtle" style={{ position: 'absolute', left: 14 }} />
          <input className="input" style={{ paddingLeft: 42 }} placeholder={t('words.search')} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('words.search')} type="search" />
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {(['all', 'scenes', 'favorites', 'learning', 'mine'] as const).map((f) => (
            <button key={f} className="chip" aria-pressed={filter === f} onClick={() => {
              if (f !== 'scenes') setFilter(f)
              if (f === 'scenes' || filter === 'scenes') setParam('scenes', f === 'scenes' ? '1' : null)
            }}>
              {f === 'all' ? t('common.all') : f === 'scenes' ? t('scene.filter') : t(`words.${f}`)}
            </button>
          ))}
          <select className="select" style={{ width: 'auto', minHeight: 32, height: 32, padding: '0 10px', fontSize: 14, borderRadius: 999 }} value={level ?? ''} onChange={(e) => setParam('level', e.target.value || null)} aria-label={t('common.level')}>
            <option value="">{t('common.level')}: {t('common.all')}</option>
            {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select className="select" style={{ width: 'auto', minHeight: 32, height: 32, padding: '0 10px', fontSize: 14, borderRadius: 999 }} value={cat ?? ''} onChange={(e) => setParam('cat', e.target.value || null)} aria-label={t('common.category')}>
            <option value="">{t('common.category')}: {t('common.all')}</option>
            {CATEGORIES.filter((c) => c !== 'grammar').map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
          </select>
          <span className="subtle num" style={{ fontSize: 'var(--text-xs)', marginLeft: 'auto' }}>{t('words.count', { n: list.length })}</span>
        </div>
      </div>

      <section className="card" style={{ paddingTop: 'var(--space-2)', paddingBottom: 'var(--space-2)' }}>
        {list.length === 0 ? <EmptyState>{t('words.none')}</EmptyState> : (
          <div className="list">
            <WordRows list={list} states={states} limit={limit} />
            {limit < list.length && (
              <button className="btn btn-secondary" onClick={() => setPage({ key, limit: limit + PAGE_SIZE })}>{t('words.more')}</button>
            )}
          </div>
        )}
      </section>
      <AddWordDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

/** The first screenful appears at once. React adds the rest in the background and stays ready for a tap. */
const WordRows = memo(function WordRows({ list, states, limit }: { list: Word[]; states: Map<string, WordState>; limit: number }) {
  const t = useT()
  const shown = useDeferredValue(limit, FIRST_ROWS)
  return (
    <>
      {list.slice(0, shown).map((w) => {
        const s = states.get(w.id)
        const thumb = sceneThumb(w)
        const score = s?.introducedAt ? learningScore(s).score : null
        return (
          <Link key={w.id} to={`/words/${encodeURIComponent(w.id)}`} className="list-row list-row-link">
            {thumb && <SceneThumb id={thumb} />}
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}>
                <strong>{w.word}</strong>
                {s?.favorite && <Star size={13} fill="var(--c-accent)" color="var(--c-accent)" />}
                {w.id.startsWith('u-') && <span className="badge">{t('words.mine')}</span>}
              </div>
              <div className="muted" style={{ fontSize: 'var(--text-sm)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.tr}</div>
            </div>
            {score != null && <span className="num subtle" style={{ fontSize: 'var(--text-xs)' }}>{score}</span>}
            <LevelBadge level={w.level} />
          </Link>
        )
      })}
    </>
  )
})

function AddWordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const p = useProfile()
  const toast = useApp((s) => s.toast)
  const [f, setF] = useState({ word: '', tr: '', definition: '', example: '', pos: 'noun', level: 'B1' as Cefr, category: 'general' as Category })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    if (!f.word.trim() || !f.tr.trim()) return
    await addCustomWord(p.id, { word: f.word.trim(), tr: f.tr.trim(), definition: f.definition.trim(), pos: f.pos, level: f.level, categories: [f.category], examples: f.example.trim() ? [f.example.trim()] : [], synonyms: [], antonyms: [] })
    toast(`+ ${f.word.trim()}`)
    setF((x) => ({ ...x, word: '', tr: '', definition: '', example: '' }))
    onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title={t('words.add')}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="field"><span className="field-label">{t('words.form.word')}</span><input className="input" value={f.word} onChange={(e) => set('word', e.target.value)} required lang="en" autoCapitalize="off" /></label>
        <label className="field"><span className="field-label">{t('words.form.tr')}</span><input className="input" value={f.tr} onChange={(e) => set('tr', e.target.value)} required /></label>
        <label className="field"><span className="field-label">{t('words.form.definition')} <span className="subtle">({t('common.optional')})</span></span><input className="input" value={f.definition} onChange={(e) => set('definition', e.target.value)} lang="en" /></label>
        <label className="field"><span className="field-label">{t('words.form.example')} <span className="subtle">({t('common.optional')})</span></span><input className="input" value={f.example} onChange={(e) => set('example', e.target.value)} lang="en" /></label>
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <select className="select" value={f.pos} onChange={(e) => set('pos', e.target.value)} aria-label={t('words.form.pos')}>{POS.map((x) => <option key={x} value={x}>{t(`pos.${x}`)}</option>)}</select>
          <select className="select" value={f.level} onChange={(e) => set('level', e.target.value)} aria-label={t('common.level')}>{CEFR_LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          <select className="select" value={f.category} onChange={(e) => set('category', e.target.value)} aria-label={t('common.category')}>{CATEGORIES.filter((c) => c !== 'grammar').map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}</select>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={!f.word.trim() || !f.tr.trim()}>{t('common.save')}</button>
        </div>
      </form>
    </Dialog>
  )
}
