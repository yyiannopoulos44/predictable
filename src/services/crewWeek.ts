import { QUESTS } from '../data'
import type { CrewMember, Quest } from '../data'
import { minutesInto, resolvesAtOn } from './betClock'
import { DAY_WORTH, dayFrom } from './dayQuests'
import { friendForecaster } from './friendForecast'
import { dayKey, makeRandom, shuffle } from './random'
import { weekStart } from './wildCard'

/**
 * What the crew did this week, in the same points the user plays for.
 *
 * The board needs a number for Marina and there is no server to ask. What
 * the app has instead is the forecaster, and the honest thing to do with it
 * is the thing the bets already do: give her a day of quests, read how
 * likely she is to finish each one, and draw the answer from that reading.
 *
 * **It is the same draw, not a parallel one.** `outcomeFor` is the bets'
 * own function, keyed by the day, the person and the quest, so the week's
 * bet and the week's board cannot come back with different answers about
 * the same friend and the same quest. A board that said Marina skipped the
 * thing you had just won a bet on her doing would be two features disagreeing
 * in front of the user.
 *
 * Her day is drawn from the whole pool. The gates that shape the user's day
 * are their own answers — budget, hours, who they live with — and the app
 * holds none of that about her: there is no account of Marina's. Reading a
 * profile the app does not have would be the invention this whole screen is
 * built to avoid, so the pool goes in whole and the forecaster, which only
 * reads what the crew data can back, is where the person comes in.
 *
 * The shape of her day is the date's, the same shape the user's day is
 * built on. Everybody in the app is living a ten-point Thursday.
 */

const POOL: Quest[] = [...QUESTS].sort((a, b) => a.id.localeCompare(b.id))

const DAY_MS = 24 * 60 * 60 * 1000

export type CrewDay = {
  day: string
  got: number
  of: number
  /**
   * Whether the day has been counted yet. A day the app has not learned
   * about is not a day somebody did nothing on.
   */
  counted: boolean
}

export type CrewWeek = {
  days: CrewDay[]
  got: number
  of: number
}

/**
 * What the friend did. Drawn from the forecast and seeded by the day, the
 * person and the quest, so it is the same answer however many times it is
 * asked and whoever asks — the board and a bet about the same quest cannot
 * come back with different ones. It is why the chance on a bet card is a
 * true statement about how often it comes back `true`.
 *
 * It does not know whether a bet was placed. Their day does not wait for it.
 */
export function outcomeFor(
  day: string,
  memberId: string,
  questId: string,
  chance: number,
): boolean {
  return makeRandom(`did-${day}-${memberId}-${questId}`)() < chance
}

/** The quests that were put to them on a given day. */
export const crewDayQuests = (member: CrewMember, day: string): Quest[] =>
  dayFrom(shuffle(POOL, makeRandom(`crew-day-${member.id}-${day}`)), day)

/** The ones they finished, drawn from the forecaster's reading of each. */
export const crewDidOn = (member: CrewMember, day: string): Quest[] =>
  crewDayQuests(member, day).filter((quest) =>
    outcomeFor(day, member.id, quest.id, friendForecaster.forecast(member, quest).chance),
  )

/** What a day of theirs paid, once it has been counted. */
export const crewPointsOn = (member: CrewMember, day: string): number =>
  crewDidOn(member, day).reduce((sum, quest) => sum + quest.worth, 0)

/**
 * Monday to today.
 *
 * Today counts for them only once it has resolved — the bets' own evening
 * minute for that date, rather than a second clock saying the same thing in
 * different words. The user's own today is counted as it is earned, because
 * the app watches them live it and photographs are what finish a quest.
 * Nobody else's day is watched, so there is one moment in the evening when
 * the app learns what the crew did, and until then their today is out there
 * rather than empty.
 */
export function crewWeek(member: CrewMember, now: Date): CrewWeek {
  const monday = weekStart(now)
  const today = dayKey(now)
  const minutes = minutesInto(now)

  const days: CrewDay[] = []
  for (
    let at = new Date(monday);
    dayKey(at) <= today;
    at = new Date(at.getTime() + DAY_MS)
  ) {
    const day = dayKey(at)
    const counted = day < today || minutes >= resolvesAtOn(day)
    days.push({
      day,
      got: counted ? crewPointsOn(member, day) : 0,
      of: DAY_WORTH,
      counted,
    })
  }

  return {
    days,
    got: days.reduce((sum, day) => sum + day.got, 0),
    of: days.reduce((sum, day) => sum + day.of, 0),
  }
}
