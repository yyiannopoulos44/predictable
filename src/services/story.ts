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
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return day
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
  })
}
