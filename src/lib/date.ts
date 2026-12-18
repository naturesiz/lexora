export const DAY_MS = 86_400_000

/** Local calendar date key, e.g. 2026-12-18 */
export function dateKey(d: Date | number = Date.now()): string {
  const x = typeof d === 'number' ? new Date(d) : d
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${day}`
}

export function startOfDay(d: number = Date.now()): number {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x.getTime()
}

export function endOfDay(d: number = Date.now()): number {
  return startOfDay(d) + DAY_MS - 1
}

/** Last n date keys, oldest first, ending today. */
export function lastNDays(n: number, now = Date.now()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(dateKey(startOfDay(now) - i * DAY_MS + 12 * 3600_000))
  return out
}
