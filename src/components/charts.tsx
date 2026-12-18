import type { ReactNode } from 'react'

/** Lightweight SVG charts (no chart library: small bundle, full control over design tokens). */

export interface Point { x: string; y: number }

export function LineChart({ series, height = 160, yMax, format = (v) => String(Math.round(v)), ariaLabel }: {
  series: Array<{ label: string; color: string; points: Point[]; area?: boolean }>
  height?: number; yMax?: number; format?: (v: number) => string; ariaLabel: string
}) {
  const W = 600, H = height, padL = 34, padR = 8, padT = 10, padB = 22
  const n = Math.max(...series.map((s) => s.points.length), 1)
  const maxY = yMax ?? Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.y))) * 1.1
  const x = (i: number) => padL + (n === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1))
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / maxY)
  const ticks = [0, 0.5, 1].map((f) => f * maxY)
  const labels = series[0]?.points ?? []
  const every = Math.ceil(labels.length / 6)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      {ticks.map((tv) => (
        <g key={tv}>
          <line className="grid-line" x1={padL} x2={W - padR} y1={y(tv)} y2={y(tv)} />
          <text x={padL - 6} y={y(tv) + 3} textAnchor="end">{format(tv)}</text>
        </g>
      ))}
      {labels.map((p, i) => (i % every === 0 || i === labels.length - 1 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{p.x}</text> : null))}
      {series.map((s) => {
        const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
        const area = `${d} L${x(s.points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
        return (
          <g key={s.label}>
            {s.area && <path d={area} fill={s.color} opacity={0.08} />}
            <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {s.points.length <= 14 && s.points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.y)} r={2.6} fill={s.color} />)}
          </g>
        )
      })}
    </svg>
  )
}

export function BarChart({ bars, height = 150, format = (v) => String(Math.round(v)), ariaLabel, color = 'var(--c-ink)' }: {
  bars: Array<{ label: string; value: number; color?: string; highlight?: boolean }>; height?: number; format?: (v: number) => string; ariaLabel: string; color?: string
}) {
  const W = 600, H = height, padB = 22, padT = 16
  const max = Math.max(1, ...bars.map((b) => b.value))
  const bw = (W / Math.max(1, bars.length)) * 0.62
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      <line className="axis-line" x1={0} x2={W} y1={H - padB} y2={H - padB} />
      {bars.map((b, i) => {
        const cx = (i + 0.5) * (W / bars.length)
        const h = ((H - padB - padT) * b.value) / max
        return (
          <g key={i}>
            <rect x={cx - bw / 2} y={H - padB - h} width={bw} height={Math.max(h, b.value > 0 ? 2 : 0)} rx={4}
              fill={b.color ?? color} opacity={b.highlight === false ? 0.35 : 1} />
            {b.value > 0 && <text x={cx} y={H - padB - h - 4} textAnchor="middle">{format(b.value)}</text>}
            <text x={cx} y={H - 6} textAnchor="middle">{b.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function RadarChart({ axes, size = 260, layers, ariaLabel }: {
  axes: string[]; layers: Array<{ label: string; color: string; values: Array<number | null> }>; size?: number; ariaLabel: string
}) {
  const c = size / 2, R = size / 2 - 34
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * R * v, c + Math.sin(angle(i)) * R * v] as const
  return (
    <svg className="chart" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} style={{ maxWidth: size }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={axes.map((_, i) => pt(i, f).join(',')).join(' ')} fill="none" className="grid-line" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1)
        const [lx, ly] = pt(i, 1.18)
        return (
          <g key={a}>
            <line x1={c} y1={c} x2={x} y2={y} className="grid-line" />
            <text x={lx} y={ly + 3} textAnchor="middle" style={{ fontSize: 11, fill: 'var(--c-text-2)' }}>{a}</text>
          </g>
        )
      })}
      {layers.map((l) => {
        const pts = l.values.map((v, i) => pt(i, Math.max(0.02, v ?? 0)).join(',')).join(' ')
        return (
          <g key={l.label}>
            <polygon points={pts} fill={l.color} fillOpacity={0.14} stroke={l.color} strokeWidth={2} strokeLinejoin="round" />
            {l.values.map((v, i) => (v == null ? null : <circle key={i} cx={pt(i, v)[0]} cy={pt(i, v)[1]} r={3} fill={l.color} />))}
          </g>
        )
      })}
    </svg>
  )
}

export function CalendarHeatmap({ days, ariaLabel, title }: { days: Array<{ date: string; value: number }>; ariaLabel: string; title?: (d: { date: string; value: number }) => string }) {
  const max = Math.max(1, ...days.map((d) => d.value))
  // pad so the first column starts on Monday
  const first = days[0] ? new Date(days[0].date + 'T12:00:00') : new Date()
  const pad = (first.getDay() + 6) % 7
  const cells: Array<{ date: string; value: number } | null> = [...Array(pad).fill(null), ...days]
  return (
    <div className="heat" role="img" aria-label={ariaLabel} style={{ gridTemplateColumns: `repeat(${Math.ceil(cells.length / 7)}, 1fr)` }}>
      {cells.map((d, i) => {
        if (!d) return <span key={i} />
        const f = d.value / max
        const bg = d.value === 0 ? undefined : `color-mix(in srgb, var(--c-success) ${Math.round(25 + f * 75)}%, var(--c-surface-3))`
        return <span key={i} className="heat-cell" style={{ background: bg }} title={title?.(d) ?? `${d.date}: ${d.value}`} />
      })}
    </div>
  )
}

export function Distribution({ segments, ariaLabel }: { segments: Array<{ label: string; value: number; color: string }>; ariaLabel: string }) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1
  return (
    <div className="stack-sm">
      <div role="img" aria-label={ariaLabel} style={{ display: 'flex', height: 12, borderRadius: 999, overflow: 'hidden', background: 'var(--c-surface-3)', gap: 2 }}>
        {segments.filter((s) => s.value > 0).map((s) => (
          <span key={s.label} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} title={`${s.label}: ${s.value}`} />
        ))}
      </div>
      <div className="chart-legend">
        {segments.map((s) => (
          <span key={s.label}><i className="dot" style={{ background: s.color }} />{s.label} <b className="num">{s.value}</b></span>
        ))}
      </div>
    </div>
  )
}

export function Legend({ items }: { items: Array<{ label: ReactNode; color: string }> }) {
  return (
    <div className="chart-legend">
      {items.map((i, k) => <span key={k}><i className="dot" style={{ background: i.color }} />{i.label}</span>)}
    </div>
  )
}

/** Memory Radar visual: distance from centre = 1 − recall probability. */
export function MemoryRadarViz({ points, size = 240, onSelect, ariaLabel }: {
  points: Array<{ id: string; label: string; r: number }>; size?: number; onSelect?: (id: string) => void; ariaLabel: string
}) {
  const c = size / 2, R = size / 2 - 8
  // radius mapping: r=1 → centre, r=0.5 → edge (anything below 0.5 pinned to edge)
  const dist = (r: number) => Math.min(1, (1 - r) / 0.5) * R
  const ring = (r: number) => dist(r)
  const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h }
  return (
    <svg className="chart" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} style={{ maxWidth: size, margin: '0 auto' }}>
      <circle cx={c} cy={c} r={R} fill="var(--c-danger-soft)" />
      <circle cx={c} cy={c} r={ring(0.75)} fill="var(--c-warning-soft)" />
      <circle cx={c} cy={c} r={ring(0.9)} fill="var(--c-success-soft)" />
      {[0.9, 0.75].map((r) => <circle key={r} cx={c} cy={c} r={ring(r)} fill="none" stroke="var(--c-border-strong)" strokeDasharray="2 3" />)}
      <line x1={c - R} x2={c + R} y1={c} y2={c} stroke="var(--c-border)" />
      <line y1={c - R} y2={c + R} x1={c} x2={c} stroke="var(--c-border)" />
      {points.map((p) => {
        const a = ((hash(p.id) % 360) * Math.PI) / 180
        const d = dist(p.r)
        const fill = p.r >= 0.9 ? 'var(--c-success)' : p.r >= 0.75 ? 'var(--c-warning)' : 'var(--c-danger)'
        return (
          <circle key={p.id} cx={c + Math.cos(a) * d} cy={c + Math.sin(a) * d} r={4.5} fill={fill} stroke="var(--c-surface)" strokeWidth={1.5}
            style={{ cursor: onSelect ? 'pointer' : undefined }} onClick={() => onSelect?.(p.id)}>
            <title>{`${p.label} · ${Math.round(p.r * 100)}%`}</title>
          </circle>
        )
      })}
    </svg>
  )
}
