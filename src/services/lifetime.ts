import type { DailyReport } from '../data'

/**
 * The user's record over the whole time they have used the app.
 *
 * This is the one number here with no window on it. The week on You is a
 * week, and the sample fortnight under it is a fortnight that can never
 * move — it is stored as offsets from today so it cannot go stale, which
 * also means it says the same thing in a year. Neither of them answers "how
 * predictable am I", which is a question about a person rather than about
 * seven days, and over a term it is the only one of the three that has
 * anything new to say.
 *
 * It is averaged over the days the user filed and nothing else, so it is the
 * same number the board prints beside their name. Two places saying "how
 * predictable you are" and meaning different arithmetic is exactly what this
 * module exists to prevent.
 */
export type Lifetime = {
  /**
   * Mean predictability over every filed day, 0–100, or null before the
   * first one. Null rather than zero: zero up there would read as the best
   * score the app can give, which is the opposite of nothing to go on.
   */
  predictability: number | null
  /** How many filed days it is over, so the screen can say what it is over. */
  days: number
}

/** Mean predictability over every day filed, or null before the first. */
export function myPredictability(reports: DailyReport[]): number | null {
  if (reports.length === 0) return null
  const total = reports.reduce((sum, report) => sum + report.predictability, 0)
  return Math.round(total / reports.length)
}

export function lifetimeFrom(reports: DailyReport[]): Lifetime {
  return { predictability: myPredictability(reports), days: reports.length }
}
