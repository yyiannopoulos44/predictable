/**
 * The shared card's own colours, fixed rather than themed. A story posted
 * from a phone in dark mode and one posted from a phone in light mode have
 * to be the same object, or it is not a thing anybody recognises.
 */
export const STORY = {
  bg: '#17110a',
  panel: '#211810',
  border: '#3d2e1f',
  text: '#f5ead8',
  muted: '#ab9679',
  accent: '#e0ac66',
} as const

/** `2026-12-07` as something a person would write. */
export function longDay(day: string): string {
  const date = dayDate(day)
  return date
    ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
    : day
}

/** `2026-12-07` as a short weekday: `Mon`. */
export function shortWeekday(day: string): string {
  const date = dayDate(day)
  return date ? date.toLocaleDateString('en-GB', { weekday: 'short' }) : day
}

/** `Thursday`, for naming one day of a week in a sentence. */
export function longWeekday(day: string): string {
  const date = dayDate(day)
  return date ? date.toLocaleDateString('en-GB', { weekday: 'long' }) : day
}

/**
 * The two ends of a week, written the way a person would: `1 – 7 December`
 * when the month holds, `29 November – 5 December` when it does not.
 */
export function dayRange(from: string, to: string): string {
  const a = dayDate(from)
  const b = dayDate(to)
  if (!a || !b) return `${from} – ${to}`
  const month = { month: 'long' } as const
  const same = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
  const left = same
    ? `${a.getDate()}`
    : `${a.getDate()} ${a.toLocaleDateString('en-GB', month)}`
  return `${left} – ${b.getDate()} ${b.toLocaleDateString('en-GB', month)}`
}

/** A stored stamp back into a local date. `new Date(s)` would read UTC. */
function dayDate(day: string): Date | null {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}
