import type { DailyReport, Quest } from '../data'
import { dayKey } from './random'
import { weekStart } from './wildCard'

/**
 * What the week has paid.
 *
 * Points come from finishing the day's quests and from nothing else now:
 * the day is worth ten whatever it holds, so a week is worth seventy and
 * the board is a comparison between people who were all offered the same
 * amount. Nothing here is stored. A filed day carries what it paid and what
 * it was worth, and today is handed in live, because the day is not over.
 */

/** What a day pays in full. One number answers for the whole feature. */
import { DAY_WORTH as WHOLE_DAY } from './dayQuests'
export { DAY_WORTH } from './dayQuests'

const DAY_MS = 24 * 60 * 60 * 1000

/** Monday first, the week as the app counts it. */
const INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export type PointsDay = {
  day: string
  /**
   * The weekday's initial, written here rather than on the screen: a date
   * turned into a letter is the same formatting the report card keeps out
   * of its two renderers, for the same reason.
   */
  label: string
  /** What was finished, in points. */
  got: number
  /** What the day was worth in full. */
  of: number
  /** Whether this is today, still being lived. */
  live: boolean
}

export type PointsWeek = {
  /** Monday's stamp. */
  from: string
  /** Monday to today, in order. Days with nothing filed are in it at zero. */
  days: PointsDay[]
  got: number
  /** What those days were worth between them. */
  of: number
}

/**
 * What a filed day paid, and what it was worth.
 *
 * The report's own two numbers, not a second sum over its quest list. They
 * were being recomputed from `quests`, which is the same arithmetic
 * `collectReport` does when it writes them — right up until a report says
 * one thing in its headline and another in its list, and then the week
 * quietly believed the list. A report that cannot be read the way it was
 * written is dropped by the validator; one that is kept is read as it
 * stands.
 */
export const pointsIn = (report: DailyReport): number => report.points

export const worthIn = (report: DailyReport): number => report.outOf

/** What today has paid so far, from the live list. */
export const pointsSoFar = (
  dayQuests: { quest: Quest }[],
  done: readonly string[],
): number =>
  dayQuests
    .filter(({ quest }) => done.includes(quest.id))
    .reduce((sum, { quest }) => sum + quest.worth, 0)

/**
 * Monday to today. `live` is today as it stands, which a filed day
 * replaces: filing is the day being written down, not a second day.
 */
export function weekPointsFrom(
  reports: DailyReport[],
  now: Date,
  live?: { got: number; of: number },
): PointsWeek {
  const monday = weekStart(now)
  const today = dayKey(now)
  const filed = new Map(reports.map((report) => [report.day, report]))

  const days: PointsDay[] = []
  for (
    let at = new Date(monday);
    dayKey(at) <= today;
    at = new Date(at.getTime() + DAY_MS)
  ) {
    const day = dayKey(at)
    const label = INITIALS[days.length] ?? ''
    const report = filed.get(day)
    // Today first, and today is live — unless the record remembers more of
    // it than this session does.
    //
    // Two things are true about today at once. The report is the day
    // written down at the moment the user pressed the button, and the day
    // goes on: finish a quest afterwards and reading the snapshot left the
    // Quests card saying "4 so far" directly above a week that did not
    // have those four in it. But a finished quest lives in a photograph
    // the open page is holding, so a reload takes the live day back to
    // nothing while the report still has the four — and then reading live
    // alone forgets them just as badly.
    //
    // So today is whichever of the two knows more of it. Both numbers come
    // from quests actually finished, so the higher one cannot invent a
    // point, and the pair is taken from one side rather than mixed. A past
    // day is always the filed figure, because a past day cannot move.
    if (day === today && live) {
      days.push(
        report && pointsIn(report) > live.got
          ? { day, label, got: pointsIn(report), of: worthIn(report), live: false }
          : { day, label, got: live.got, of: live.of, live: true },
      )
    } else if (report) {
      days.push({ day, label, got: pointsIn(report), of: worthIn(report), live: false })
    } else {
      // A day nobody filed paid nothing and still asked for ten. Leaving it
      // out of the week would make the number say more about how often
      // somebody opens the app than about what they did. Today is the
      // exception while it is still being lived: it has not asked yet.
      days.push({ day, label, got: 0, of: day === today ? 0 : WHOLE_DAY, live: false })
    }
  }

  return {
    from: dayKey(monday),
    days,
    got: days.reduce((sum, day) => sum + day.got, 0),
    of: days.reduce((sum, day) => sum + day.of, 0),
  }
}
