import { QUESTS } from '../data'
import type { Quest, UserProfile, WildCardToken } from '../data'
import { fillTemplate } from './profileBuilder'
import { makeRandom } from './random'
import { isPossibleFor } from './recommenderService'
import { dayStamp } from './reportService'
import { longWeekday } from './story'

/**
 * One challenge a week, on a day the user does not choose. Everything else
 * in this app is a suggestion the user can ignore without consequence; the
 * wild card is the one thing that asks for something, and it asks once a
 * week so that asking still means something.
 *
 * What it asks for is a `disruption: 3` quest — the hardest tier in the
 * pool, which is the point: a challenge the user would have done anyway is
 * not a challenge. It is still filtered by the profile, because "medium to
 * hard" and "impossible for you" are different things, and the app has a
 * rule about never asking for the second.
 */

/** The hardest tier of quest. Nothing easier is worth a day off. */
const HARD = 3
/** What it falls back to if the profile rules out every hard one. */
const FALLBACK = 2

export type WildCard = {
  /** The Monday of the week it belongs to. One a week, keyed by this. */
  week: string
  /** The day it lands, `YYYY-MM-DD`. */
  day: string
  /** `Thursday` — the day is named out loud before it arrives. */
  weekday: string
  /** The last day it can be taken: the Sunday of its own week. */
  until: string
  quest: Quest
  /** Whether it has landed yet. A card is only ever for the current week. */
  state: 'upcoming' | 'live'
  /** True for the one that lands on the day the user joined. */
  first: boolean
}

const dayOf = (from: Date, offset: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset)

/** The Monday of this date's week. Weeks start on Monday, as the card does. */
export function weekStart(date: Date): Date {
  // getDay is 0 for Sunday, which belongs to the week that began six days
  // earlier rather than to the one starting tomorrow.
  const back = (date.getDay() + 6) % 7
  return dayOf(date, -back)
}

/**
 * The week's card, or null when the profile rules out every quest hard
 * enough to be worth one.
 *
 * The first one lands on the day the user joined. Every week after that it
 * lands on a day seeded from the week, so it is the same day all week and a
 * different day next week — the same rule the predictions follow. A first
 * card that arrived on some later day would mean a new user could install
 * the app and be told to come back on Thursday, which is a poor first
 * minute and, for anybody marking this, an invisible feature.
 */
export function wildCardFor(
  today: Date,
  profile: UserProfile | null,
): WildCard | null {
  const monday = weekStart(today)
  const week = dayStamp(monday)

  const possible = QUESTS.filter((q) => isPossibleFor(q, profile))
  const pool = possible.filter((q) => q.disruption === HARD)
  const chooseFrom = pool.length > 0 ? pool : possible.filter((q) => q.disruption === FALLBACK)
  if (chooseFrom.length === 0) return null

  const rand = makeRandom(`wild-${week}`)
  const landing = Math.floor(rand() * 7)
  const quest = chooseFrom[Math.floor(rand() * chooseFrom.length)]

  // The week somebody joins, the card is waiting for them.
  const joined = profile ? new Date(profile.createdAt) : null
  const first =
    joined !== null && dayStamp(weekStart(joined)) === week
  const day = dayStamp(first ? joined! : dayOf(monday, landing))

  const stamped = dayStamp(today)
  return {
    week,
    day,
    weekday: longWeekday(day),
    until: dayStamp(dayOf(monday, 6)),
    quest: {
      ...quest,
      title: fillTemplate(quest.title, profile),
      blurb: fillTemplate(quest.blurb, profile),
    },
    state: stamped >= day ? 'live' : 'upcoming',
    first,
  }
}

/** The token earned in a given week, if the challenge was finished. */
export const earnedIn = (tokens: WildCardToken[], week: string) =>
  tokens.find((t) => t.week === week)

/** Tokens in hand: earned and not yet spent. */
export const unspent = (tokens: WildCardToken[]) =>
  tokens.filter((t) => t.spentOn === undefined)

/** Every day a token has been spent on. These are the days off. */
export const daysOff = (tokens: WildCardToken[]): string[] =>
  tokens.flatMap((t) => (t.spentOn ? [t.spentOn] : []))

/** Whether this day was bought with a wild card. */
export const isDayOff = (tokens: WildCardToken[], day: Date) =>
  daysOff(tokens).includes(dayStamp(day))

/** Why today cannot be bought off, or null when it can. */
export type DayOffRefusal =
  /** Nothing in hand. The challenge has to be finished first. */
  | 'none-held'
  /** Already bought. One day off is one day off. */
  | 'taken'
  /** Today is written down. There is nothing left to buy. */
  | 'filed'

/**
 * A day off is a day the app does not ask for anything — and a filed day
 * has already been asked and answered. Its quests are in the record, its
 * points are counted, the streak has its day.
 *
 * Spending the week's one token on it would buy nothing and still cost a
 * week, which on its own would be a poor deal quietly made. Worse, a day
 * off empties the day it lands on: the points earned before filing would
 * come off the record along with the quests they came from. So the offer is
 * refused in words, the way a bet and a photograph are, rather than taken
 * and regretted.
 */
export const dayOffRefusalFor = (
  held: number,
  alreadyOff: boolean,
  todayFiled: boolean,
): DayOffRefusal | null => {
  if (alreadyOff) return 'taken'
  if (todayFiled) return 'filed'
  if (held < 1) return 'none-held'
  return null
}
