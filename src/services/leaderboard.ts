import type { CrewMember, DailyReport } from '../data'

/**
 * The crew ranked by how badly the model reads them.
 *
 * This reverses a decision from phase 3. After the first round of user
 * testing the crew was built as a feed with no scores and no order but the
 * alphabet, on the grounds that any other order is a league table. It is a
 * league table now, by the user's decision, and the reasoning that put the
 * scores away is worth keeping in view rather than deleting: a board like
 * this is a reason to perform for a number.
 *
 * What makes it defensible is which number it ranks. Being *less* predictable
 * is what moves somebody up, so the board rewards the thing this app is
 * about — a day the model did not see coming — and not turning up, not
 * doing the most quests, and not posting the most photographs. The streak is
 * printed beside the number and is deliberately not part of the sort, which
 * is the one thing that keeps it from quietly becoming an attendance chart.
 */

export type BoardRow = {
  /** 1 is the least predictable. Null for anybody with no days behind them. */
  rank: number | null
  id: string
  name: string
  initials: string
  mine: boolean
  /** Mean predictability, 0–100. Null when there is nothing to average. */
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
): BoardRow[] {
  const mine = myPredictability(reports)

  const rows: BoardRow[] = [
    {
      rank: null,
      id: 'me',
      name: me.name,
      initials: me.initials,
      mine: true,
      predictability: mine,
      days: reports.length,
      streak: me.showsStreak ? me.streak : null,
    },
    ...crew.map((member) => ({
      rank: null,
      id: member.id,
      name: member.name,
      initials: member.initials,
      mine: false,
      predictability: member.predictability,
      days: member.daysTracked,
      streak: member.sharesStreak ? member.streak : null,
    })),
  ]

  // Least predictable first. Ties broken by name so the board never wobbles
  // between renders, the same discipline the ranking follows. Anybody with
  // no days behind them sits at the bottom unranked rather than at 0, which
  // would read as the best score on the board.
  const ranked = rows
    .filter((r) => r.predictability !== null)
    .sort(
      (a, b) =>
        (a.predictability ?? 0) - (b.predictability ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .map((row, i) => ({ ...row, rank: i + 1 }))

  const unranked = rows
    .filter((r) => r.predictability === null)
    .sort((a, b) => a.name.localeCompare(b.name))

  return [...ranked, ...unranked]
}
