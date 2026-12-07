import type { DailyReport } from '../data'
import { dayStamp } from './reportService'

/**
 * Days in a row, which this app spent three phases refusing to count. It
 * counts them now because a reward has to protect something: a wild card
 * buys a day off, and a day off is only worth having if skipping would
 * otherwise cost you. See the Phase 8 note in CLAUDE.md.
 *
 * What it counts is filing the day — the one act the app actually records.
 * Not doing a quest, which is a suggestion and never an obligation, and not
 * breaking a prediction, which would make the streak a reward for being
 * interesting rather than for turning up.
 *
 * Nothing is stored. The streak is derived from the filed reports and the
 * spent wild cards every time it is read, so there is no counter that can
 * drift away from the days behind it, and no migration when the rules
 * change.
 *
 * It counts nothing but what this user did. The sample fortnight is stored
 * as offsets from today so it cannot go stale, which means yesterday is
 * always covered by it: fold that in and the streak is 14 whatever day you
 * ask, and can never break. A number that cannot fall is not a streak, and a
 * day off that protects it is protecting nothing.
 */
export type Streak = {
  /** Consecutive days accounted for, counting back from the last one. */
  days: number
  /** Whether today is one of them. */
  today: boolean
  /** The longest run in everything the app knows about. */
  best: number
}

const stepBack = (from: Date, days: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() - days)

/** `2026-12-08` as a local date. `new Date(s)` would read it as UTC. */
function dateOf(stamp: string): Date {
  const [year, month, day] = stamp.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

const dayAfter = (stamp: string) => {
  const date = dateOf(stamp)
  return dayStamp(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1))
}

/** Every day the user turned up for: filed, or bought with a wild card. */
export function accountedFor(
  reports: DailyReport[],
  offDays: string[],
): Set<string> {
  const days = new Set<string>()
  for (const report of reports) days.add(report.day)
  // A day bought with a wild card counts as turned up for. That is the
  // whole reward: the user already paid for it with the challenge.
  for (const day of offDays) days.add(day)
  return days
}

export function streakFrom(
  reports: DailyReport[],
  offDays: string[] = [],
  now: Date = new Date(),
): Streak {
  const days = accountedFor(reports, offDays)
  const today = days.has(dayStamp(now))

  // A day that is not over yet has not been missed. With today unfiled the
  // run is measured from yesterday and is still alive: the user has until
  // midnight, and a streak that broke at breakfast would be a lie.
  let back = today ? 0 : 1
  let count = 0
  while (days.has(dayStamp(stepBack(now, back)))) {
    count += 1
    back += 1
  }

  return { days: count, today, best: longestRun(days) }
}

function longestRun(days: Set<string>): number {
  let best = 0
  let run = 0
  let previous: string | null = null

  // Sorting `YYYY-MM-DD` as text sorts it as dates, which is most of why the
  // stamp is written that way round.
  for (const day of [...days].sort()) {
    run = previous !== null && dayAfter(previous) === day ? run + 1 : 1
    previous = day
    if (run > best) best = run
  }

  return best
}
