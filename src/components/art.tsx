import type { CSSProperties, ReactNode } from 'react'
import { CEFR_LEVELS } from '../content/constants'
import type { Cefr } from '../content/schema'

/** Drawn by scripts/scenes/covers.mjs into public/art. */
export type ArtName = 'morning' | 'afternoon' | 'evening' | 'done' | 'review' | 'learn' | 'radar' | 'exam' | 'mistakes' | 'map' | 'stories'
  | 'sim' | 'grammar' | 'reading' | 'listening' | 'vocabulary' | 'placement' | 'welcome' | 'lasting' | 'words' | 'progress' | 'empty'

/** Decoration next to a text that says the same, so screen readers skip it. A missing file leaves no broken picture. */
function Picture({ path, className = '' }: { path: string; className?: string }) {
  return <img className={`art ${className}`} src={`${import.meta.env.BASE_URL}${path}.svg`} alt="" width={600} height={240} loading="lazy" decoding="async"
    onError={e => { e.currentTarget.hidden = true }} />
}

export const Art = ({ name, className }: { name: ArtName; className?: string }) => <Picture path={`art/${name}`} className={className} />
/** `id` must come from a bundled story or dialogue. */
export const Cover = ({ id, className }: { id: string; className?: string }) => <Picture path={`covers/${id}`} className={className} />
/** `id` must come from the scene list (features/learn/scenes.ts). */
export const SceneThumb = ({ id, className = 'art-thumb' }: { id: string; className?: string }) => <Picture path={`scenes/${id}`} className={className} />

/** Icon on a tinted square. `color` is a design token. */
export function Tile({ color, children }: { color: string; children: ReactNode }) {
  return <span className="tile" style={{ '--tile': `var(${color})` } as CSSProperties} aria-hidden>{children}</span>
}

/** Six steps from A1 to C2 with a flag on the measured level. */
export function LevelSteps({ level, label }: { level: Cefr; label: string }) {
  const at = CEFR_LEVELS.indexOf(level)
  const W = 44, top = (i: number) => 92 - i * 12
  return (
    <svg className="level-steps" viewBox="0 0 264 122" role="img" aria-label={label}>
      {CEFR_LEVELS.map((l, i) => (
        <g key={l}>
          <rect x={i * W + 1} y={top(i)} width={W - 2} height={104 - top(i)} rx={5}
            fill={i <= at ? `color-mix(in srgb, var(--c-accent) ${40 + i * 12}%, var(--c-listening))` : 'var(--c-surface-3)'} />
          <text x={i * W + W / 2} y={118} textAnchor="middle" className={i === at ? 'now' : undefined}>{l}</text>
        </g>
      ))}
      <g transform={`translate(${at * W + W / 2 - 6} ${top(at)})`}>
        <path d="M0 0v-28" stroke="var(--c-text)" strokeWidth={2.5} strokeLinecap="round" />
        <path d="M1-28q7-4 12 0t11 0v13q-6 3-11 0t-12 0z" fill="var(--c-accent)" />
      </g>
    </svg>
  )
}

/** One dot for each study day, for example the four days of the Lasting tab. */
export function DayDots({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div className="day-dots" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
      {Array.from({ length: total }, (_, i) => <span key={i} data-done={i < done || undefined}>{i < done ? '✓' : i + 1}</span>)}
    </div>
  )
}
