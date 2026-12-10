import { DAY_WORTH } from '../services'
import type { DailyReport } from '../services'

const KEY = 'predictable.reports'

/** How long the upload pretends to take. Long enough to be a state. */
const UPLOAD_MS = 900

/**
 * The store the reports are filed to. There is no server: this is the shape
 * one would have, behind a promise, so a real endpoint is a change in this
 * file and nowhere else.
 *
 * Nothing in `screens/` reads a report back. That is the point of it — the
 * user files the day and it becomes part of a profile they do not get to
 * audit, which is the thing this project is about. What they *are* told is
 * that it happened, and how many days have gone in.
 */
export interface ReportStore {
  upload(report: DailyReport): Promise<void>
  all(): DailyReport[]
  clear(): void
}

export const reportStore: ReportStore = {
  async upload(report) {
    await new Promise((resolve) => setTimeout(resolve, UPLOAD_MS))
    const kept = this.all().filter((r) => r.day !== report.day)
    write([...kept, report])
  },

  all() {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed.filter(isReport)
    } catch {
      return []
    }
  },

  clear() {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // Nothing to do; the caller resets its own state either way.
    }
  },
}

function write(reports: DailyReport[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reports))
  } catch {
    // The day just will not survive a reload. Reporting it to the user
    // would be worse than losing it: there is nothing they can do.
  }
}

/**
 * Stored JSON is untrusted: an older build may have written another shape.
 *
 * `outOf` and a quest's `ofTheDay` arrived in phase 12 with the day that is
 * worth ten, and a report without them cannot answer what its day asked
 * for. Kept, such a report read as a day that asked for nothing, which
 * quietly shrank the week's denominator and the board with it — the number
 * was wrong and nothing on screen could have told the user why. The bets'
 * validator drops a phase 11 bet for the same reason: a record that cannot
 * answer the question is worse than no record.
 *
 * The numbers are bounded here as well as typed, which they did not need
 * to be while the week re-added the quest list and was bounded by it. Now
 * that `pointsIn` reads the record's own figure, `"points": 999` in
 * localStorage is 999 on the board, a negative `outOf` prints "0 of -10",
 * and one `NaN` turns the whole week into one. A number that cannot be
 * true of a day is not a number this app will print.
 */
const dayNumber = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max
export function isReport(value: unknown): value is DailyReport {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<DailyReport>
  return (
    typeof v.day === 'string' &&
    typeof v.filedAt === 'number' &&
    Number.isFinite(v.filedAt) &&
    dayNumber(v.predictability, 100) &&
    dayNumber(v.outOf, DAY_WORTH) &&
    dayNumber(v.points, v.outOf) &&
    dayNumber(v.total, Number.MAX_SAFE_INTEGER) &&
    dayNumber(v.defied, v.total) &&
    Array.isArray(v.predictions) &&
    Array.isArray(v.quests) &&
    v.quests.every(
      (quest) =>
        typeof quest === 'object' &&
        quest !== null &&
        typeof (quest as { ofTheDay?: unknown }).ofTheDay === 'boolean' &&
        typeof (quest as { worth?: unknown }).worth === 'number',
    ) &&
    Array.isArray(v.categories)
  )
}
