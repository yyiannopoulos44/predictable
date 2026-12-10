import { makeRandom, shuffle } from './random'
import { dayStamp } from './reportService'

/**
 * When a bet's day arrives, closes and answers.
 *
 * Its own module because two things need it and neither should have to
 * import the other: the bets, and the crew's week — which counts a day of
 * somebody else's only once it has resolved, and takes the minute from here
 * rather than keeping a second clock that says the same thing in different
 * words.
 */

/** Two or three a week. Fewer is forgettable, more is a betting app. */
const FEWEST = 2
const MOST = 3

/** Minutes past midnight, and the half-hour steps each one can land on. */
const SENT = 8 * 60
const CLOSES = 17 * 60
const RESOLVES = 20 * 60
const STEPS = 4
const STEP = 30

const dayOf = (from: Date, offset: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset)

const landing = (seed: string, from: number) =>
  from + Math.floor(makeRandom(seed)() * STEPS) * STEP

/** A time of day as a clock face, so no screen has to format one. */
export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** Minutes past midnight, from a clock. */
export const minutesInto = (at: Date) => at.getHours() * 60 + at.getMinutes()

/**
 * Read off the day alone, so a bet placed weeks ago can still be told
 * whether its day has answered without rebuilding the day it was placed on.
 */
export const sentAtOn = (day: string) => landing(`bet-sent-${day}`, SENT)
export const closesAtOn = (day: string) => landing(`bet-closes-${day}`, CLOSES)
export const resolvesAtOn = (day: string) => landing(`bet-resolves-${day}`, RESOLVES)

/** Whether that day has answered yet, given the clock. */
export function hasResolved(day: string, now: Date): boolean {
  const today = dayStamp(now)
  if (day !== today) return day < today
  return minutesInto(now) >= resolvesAtOn(day)
}

/**
 * Which days of this week carry a bet. Seeded by the week, like the wild
 * card's day and the crew challenge, so it is settled before the week starts
 * and the same all week.
 */
export function betDaysIn(monday: Date): string[] {
  const rand = makeRandom(`bets-${dayStamp(monday)}`)
  const count = FEWEST + Math.floor(rand() * (MOST - FEWEST + 1))
  return shuffle([0, 1, 2, 3, 4, 5, 6], rand)
    .slice(0, count)
    .sort((a, b) => a - b)
    .map((offset) => dayStamp(dayOf(monday, offset)))
}
