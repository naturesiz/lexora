# Design System

Source of truth: `src/design/tokens.css`. Components use CSS variables only — never hard-coded colours, sizes or durations.

## Principles
Calm, editorial, premium. Ink-and-paper palette, one brand accent used sparingly, no decorative gradients, no emoji UI.
Learning screens are focus mode: no navigation, one task, one primary action.

## Tokens
- **Type**: UI = Inter Variable; display/words/examples = Newsreader Variable (serif, optical sizing). Scale `--text-2xs … --text-5xl`, multiplied by `--font-scale` (user setting).
- **Colour** (light / dark via `[data-theme]`): `--c-bg`, `--c-surface(-2,-3)`, `--c-border(-strong)`, `--c-text(-2,-3)`, `--c-ink` (primary action), `--c-accent` (#E4572E brand, progress ring, highlights), semantic `--c-success/warning/danger/info` + `-soft` variants.
- **Skills**: `--c-vocabulary` blue, `--c-grammar` violet, `--c-reading` green, `--c-listening` amber. **Ratings**: `--c-again/hard/good/easy`.
- **Space**: 4-pt grid `--space-1 … --space-20`. **Radius**: `--radius-xs … --radius-2xl`, `--radius-pill`.
- **Motion**: `--dur-fast 120ms / base 200 / slow 340 / flip 520`, `--ease-out`, `--ease-spring`. All zeroed under `prefers-reduced-motion` or the in-app "Reduce motion" setting.
- **Elevation**: `--shadow-xs … lg`, restrained; dark mode uses hairline rings instead of shadows.

## Layout
< 900 px: bottom tab bar (5 tabs) with safe-area insets. ≥ 900 px: 248 px sidebar. Content max 1080 px; reading max 680 px.

## Components (`src/components`)
Avatar, LevelBadge, ProgressBar, Ring, Stat, EmptyState, NoData, PageHeader, Segmented, Switch, Dialog, ConfirmDialog, SpeakButton, Toasts, Highlighted.
Charts (SVG, token-coloured): LineChart, BarChart, RadarChart, CalendarHeatmap, Distribution, MemoryRadarViz.
CSS classes: `.card`, `.btn-{primary,secondary,ghost,danger}`, `.btn-{sm,lg,block}`, `.chip`, `.badge-*`, `.list-row`, `.option` (+ `.correct/.wrong/.dim`), `.flash*`, `.kmap*`.

## Icons
lucide-react only, stroke 1.6–1.8, 16–22 px.

## Accessibility
Focus-visible rings, ≥44 px touch targets, aria labels on icon buttons, `role=progressbar/switch/dialog`, keyboard shortcuts in sessions (1–4 answer/rate, Space flip, Enter continue), text-size setting, reduced motion.

## Touch and keyboard checks

Use the 44px touch token for buttons and compact controls. Swatches and switch tracks can remain visually smaller inside the button. Wrap segmented groups when text is enlarged. Test tertiary text against each solid surface in both themes (target 4.5:1). Check the dialog in both tab directions and restore focus to its opener on dismissal.
