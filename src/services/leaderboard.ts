import type { CrewMember, DailyReport } from '../data'
import { crewWeek } from './crewWeek'

/**
 * The crew ranked by the points they have taken off this week.
 *
 * This reverses a decision from phase 3. After the first round of user
 * testing the crew was built as a feed with no scores and no order but the
 * alphabet, on the grounds that any other order is a league table. It is a
 * league table now, by the user's decision, and the reasoning that put the
 * scores away is worth keeping in view rather than deleting: a board like
 * this is a reason to perform for a number.
 *
 * **It ranked predictability until phase 12, and that is reversed too**, by
 * the user's decision: the board is the points now, and the predictability
 * is printed beside them. What phase 10 argued for the old sort — that what
 * makes a board defensible is which number it ranks — is the reason this one
 * had to be built properly rather than hung off the old column. These points
 * only come from quests, every day is worth the same ten whoever is living
 * it, and a week has a ceiling, so the way up is to do the things the app
 * puts in front of you and not to turn up oftenest or post most. The streak
 * is still printed and still never sorted on, which is the one thing that
 * keeps this from quietly becoming an attendance chart.
 *
 * One thing the old sort did that this one cannot: it ranked a number the
 * user could only move by being hard to read, which made climbing it and
 * filing the day the same act. Points can be farmed in the sense that doing
 * more quests is doing more quests — but the day's ten is the ceiling on
 * that, which is what the whole of phase 12 is about.
 */

export type BoardRow = {
  /** 1 is the most points this week. Everybody has a week, so never null. */
  rank: number
  id: string
  name: string
  initials: string
  mine: boolean
  /** Points this week: what the board is sorted on. */
  points: number
  /** What those days asked for between them, so the figure has a scale. */
  outOf: number
  /**
   * Mean predictability, 0–100. Printed, never sorted on — it is the other
   * number about the same week and the two are not interchangeable. Null
   * when there is nothing to average, which only the user can be.
   */
  predictability: number | null
  /** How many days it was averaged over. The user can check the weight. */
  days: number
  /** Days in a row, when its owner chose to show it. Never ranked. */
  streak: number | null
}

/** The user's own entry, as the screen knows them. */
export type BoardSelf = {
  name: string
  initials: string
  streak: number
  showsStreak: boolean
  /** Their week, counted live: the one week in the app that is watched. */
  points: number
  outOf: number
}

/**
 * The user's own number, averaged over the days they actually filed.
 *
 * Not the sample fortnight on the You screen. That history is stored as
 * offsets from today so it cannot go stale, which also means it never
 * changes — and a position on a board that cannot move is not a position.
 * It is the same trap the streak fell into in phase 8, and the same way out.
 */
export function myPredictability(reports: DailyReport[]): number | null {
  if (reports.length === 0) return null
  const total = reports.reduce((sum, r) => sum + r.predictability, 0)
  return Math.round(total / reports.length)
}

export function leaderboard(
  crew: CrewMember[],
  reports: DailyReport[],
  me: BoardSelf,
  now: Date,
): BoardRow[] {
  const rows = [
    {
      rank: 0,
      id: 'me',
      name: me.name,
      initials: me.initials,
      mine: true,
      points: me.points,
      outOf: me.outOf,
      predictability: myPredictability(reports),
      days: reports.length,
      streak: me.showsStreak ? me.streak : null,
    },
    ...crew.map((member) => {
      const week = crewWeek(member, now)
      return {
        rank: 0,
        id: member.id,
        name: member.name,
        initials: member.initials,
        mine: false,
        points: week.got,
        outOf: week.of,
        predictability: member.predictability as number | null,
        days: member.daysTracked,
        streak: member.sharesStreak ? member.streak : null,
      }
    }),
  ]

  // Most points first, ties broken by name so the board never wobbles
  // between renders — the same discipline the ranking has followed since
  // phase 3.
  //
  // Nobody sits unranked any more. Under the old sort a user with no filed
  // days had no number at all, and a zero up there would have read as the
  // best score on the board; a zero here reads as what it is, a week in
  // which nothing was finished, so everybody has a place from Monday
  // morning.
  return rows
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .map((row, i) => ({ ...row, rank: i + 1 }))
}
