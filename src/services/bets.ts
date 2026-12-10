import type { CrewMember, PlacedBet, Quest } from '../data'
import { betDaysIn, clock, closesAtOn, hasResolved, minutesInto, resolvesAtOn, sentAtOn } from './betClock'
import { crewDayQuests, outcomeFor } from './crewWeek'
import { friendForecaster } from './friendForecast'
import { fillTemplate } from './profileBuilder'
import { makeRandom, shuffle } from './random'
import { dayStamp } from './reportService'
import { longWeekday } from './story'
import type { FriendForecast, RankContext, RecommenderState } from './types'
import { weekStart } from './wildCard'

/**
 * Two or three times a week, on days nobody picks, the app asks you to put
 * something behind a reading: will this friend finish this quest today?
 *
 * **What it is played for, since phase 12, is the quest's own points.** The
 * quest on the card is one of that friend's own day — they get its worth if
 * they finish it and nothing if they do not. Read them right and you take
 * what they would have taken, without it costing them anything they earned.
 * Read them wrong and the same number comes off you. No stake, no odds, no
 * float: one quest, one price, both ways.
 *
 * That is why the bet is only offered where the model is genuinely unsure.
 * A symmetric payout makes betting with the model correct at any other
 * reading — backing a 90% friend would be free points for agreeing with the
 * app, and the app would be paying people to trust it, which is the exact
 * opposite of what every other screen here argues for. Between about a third
 * and two thirds the model has no edge to hand over, and the question is
 * worth asking because neither of you knows.
 *
 * The honest problem is the result. There is no server, Marina is sample
 * data, and nobody can tell you what she did — so the outcome is **drawn
 * from the forecast**, seeded by the bet, by the same `outcomeFor` the
 * board's week is built from. That is not a shortcut around the missing
 * half; it is the only arrangement in which the number on the card is true
 * of the thing it describes. A mockup that resolved these by coin flip would
 * be printing a percentage it then ignored.
 *
 * Three states and two of the times matter. It arrives in the morning, it
 * closes in the late afternoon — you cannot bet on a day that has already
 * happened — and it resolves in the evening, which is the second
 * notification the user asked for.
 */

/**
 * The band the model counts as unsure. Outside it one side is simply the
 * better bet and the card would be a quiz with the answer printed on it.
 */
export const UNSURE_FROM = 0.35
export const UNSURE_TO = 0.65

export const isUnsure = (chance: number) =>
  chance >= UNSURE_FROM && chance <= UNSURE_TO

export type BetSide = 'will' | 'wont'

export type BetState =
  /** Sent later today. The card is a time and nothing else. */
  | 'upcoming'
  /** Open for a bet. */
  | 'open'
  /** Closed, and the day has not answered yet. */
  | 'locked'
  /** The day has answered. */
  | 'settled'

export type Bet = {
  /** Stable, and says what it is about: the day, the person, the quest. */
  id: string
  /** The day it belongs to, `YYYY-MM-DD`. One at most. */
  day: string
  weekday: string
  member: CrewMember
  quest: Quest
  /**
   * What the quest pays, which is what the bet is for in both directions.
   * Carried on the bet rather than read off the quest at settling time: the
   * terms a bet was taken at cannot be revised afterwards.
   */
  worth: number
  /** The reading the bet is taken against, with its own working. */
  forecast: FriendForecast
  /** Minutes past midnight. */
  sentAt: number
  closesAt: number
  resolvesAt: number
  /** The same three as clock faces, so no screen formats a time. */
  sent: string
  closes: string
  resolves: string
  state: BetState
  /**
   * What they did — and null until the bet has resolved. The answer is not
   * in the object before it is on the screen: a result sitting in here at
   * breakfast is one a curious user can read out of the page.
   */
  didIt: boolean | null
}

export type BetResult = {
  won: boolean
  /** What it moved the week by: the quest's worth, either sign. */
  net: number
}

export { betDaysIn, hasResolved, resolvesAtOn, sentAtOn, closesAtOn } from './betClock'
export { outcomeFor } from './crewWeek'

/**
 * Today's bet, or null. Not every day has one, an empty crew has nothing to
 * bet about, and a day the model is sure about every way it looks has no
 * question worth asking.
 *
 * A day off is not decided here. It is the store's rule, in the one place
 * every other day-off rule lives, because that is where the week is read —
 * and it does take the bet with it. A day the user bought off is a day the
 * app does not ask them for anything, and a bet is the one thing here that
 * asks for something back.
 *
 * `at` is the clock, and only its time of day is read — the day itself comes
 * from `context.today`, which is the day the app is showing. Passing the two
 * separately is what lets the card be looked at later in its own day without
 * the whole app pretending it is tomorrow.
 */
export function betFor(
  _state: RecommenderState,
  context: RankContext,
  at: Date,
): Bet | null {
  const crew = context.crew ?? []
  if (crew.length === 0) return null

  const day = dayStamp(context.today)
  const days = betDaysIn(weekStart(context.today))
  const index = days.indexOf(day)
  if (index === -1) return null

  // A different person for each of the week's bets: a permutation rather
  // than a draw, so two bets in one week are never about the same friend.
  //
  // Sorted by id before it is shuffled, because the crew arrive in whatever
  // order the caller holds them in — the Crew screen keeps them alphabetical
  // and the data file does not — and which friend today's bet is about has
  // no business depending on that.
  const roster = [...crew].sort((a, b) => a.id.localeCompare(b.id))
  const member = shuffle(roster, makeRandom(`bet-who-${days[0]}`))[
    index % roster.length
  ]

  /*
   * The quest comes off that friend's own day, not the user's list.
   *
   * It used to come from the pool the user was being offered, which was
   * fine while a bet was played for a stake out of a float. It is not fine
   * now: the bet pays what the friend would have taken, so it has to be
   * about something they could actually have taken. A quest that was never
   * on Marina's day pays Marina nothing whatever she does, and the sentence
   * on the card would be false.
   */
  const unsure = crewDayQuests(member, day)
    .map((quest) => ({ quest, forecast: friendForecaster.forecast(member, quest) }))
    .filter(({ forecast }) => isUnsure(forecast.chance))

  // A seeded order over the candidates rather than an index into them. The
  // two are the same until the list changes, and then they are not — the
  // lesson phase 9 learned about the group challenge and phase 11 learned
  // again here.
  const keyed = unsure
    .map((entry) => ({
      ...entry,
      key: makeRandom(`bet-what-${day}-${member.id}-${entry.quest.id}`)(),
    }))
    // Ties broken by id, so the choice cannot wobble between renders.
    .sort((a, b) => a.key - b.key || a.quest.id.localeCompare(b.quest.id))
  if (keyed.length === 0) return null

  const { quest, forecast } = keyed[0]
  const sentAt = sentAtOn(day)
  const closesAt = closesAtOn(day)
  const resolvesAt = resolvesAtOn(day)

  const minutes = minutesInto(at)
  const betState: BetState =
    minutes < sentAt
      ? 'upcoming'
      : minutes < closesAt
        ? 'open'
        : minutes < resolvesAt
          ? 'locked'
          : 'settled'

  return {
    id: `${day}-${member.id}-${quest.id}`,
    day,
    weekday: longWeekday(day),
    member,
    quest: {
      ...quest,
      title: fillTemplate(quest.title, context.profile ?? null),
      blurb: fillTemplate(quest.blurb, context.profile ?? null),
    },
    worth: quest.worth,
    forecast,
    sentAt,
    closesAt,
    resolvesAt,
    sent: clock(sentAt),
    closes: clock(closesAt),
    resolves: clock(resolvesAt),
    state: betState,
    didIt:
      betState === 'settled'
        ? outcomeFor(day, member.id, quest.id, forecast.chance)
        : null,
  }
}

/**
 * What a side came to, once the day has answered. Symmetric: the quest's
 * worth, with the sign of whether the user read their friend right.
 *
 * One copy, used by the week and by anything else that needs to say what a
 * bet made. Two copies of this arithmetic would be two places for the sign
 * to go the wrong way.
 */
export function resultOf(
  side: BetSide,
  didIt: boolean,
  worth: number,
): BetResult {
  const won = side === (didIt ? 'will' : 'wont')
  return { won, net: won ? worth : -worth }
}

/* ------------------------------------------------------------------ *
 * The week.
 * ------------------------------------------------------------------ */

/** A bet whose day has answered, with what it came to. */
export type SettledBet = {
  bet: PlacedBet
  didIt: boolean
  result: BetResult
}

export type BetWeek = {
  /** Monday's stamp: the week these bets belong to. */
  from: string
  /** What the week's settled bets have made, net. */
  net: number
  /** Newest first. */
  settled: SettledBet[]
  /** Placed, and still waiting on the day. Newest first. */
  open: PlacedBet[]
  won: number
  lost: number
}

const newestFirst = <T extends { placedAt: number }>(bets: T[]) =>
  [...bets].sort((a, b) => b.placedAt - a.placedAt)

/**
 * This week's bets and what they came to.
 *
 * It was a balance until phase 12 — a float of a hundred, a stake of twenty,
 * and every bet the user had ever placed adding up to a number they carried
 * around. The points are the quests' now and the quests are measured by the
 * week, so the bets are too: what a bet does is move this week, up or down,
 * by what the quest was worth.
 *
 * Nothing is stored but the choice and the terms. Whether it won and what it
 * paid are worked out on every read — the same discipline the streak follows,
 * and for the same reason: a stored total is one that can drift away from
 * the days behind it.
 */
export function betWeekFrom(
  placed: PlacedBet[],
  now: Date,
): BetWeek {
  const from = dayStamp(weekStart(now))
  const today = dayStamp(now)
  const thisWeek = placed.filter((bet) => bet.day >= from && bet.day <= today)

  const resolved = thisWeek.filter((bet) => hasResolved(bet.day, now))
  const waiting = thisWeek.filter((bet) => !hasResolved(bet.day, now))

  const settled: SettledBet[] = newestFirst(resolved).map((bet) => {
    // The chance stored with the bet, never a fresh reading: the terms a bet
    // was taken at cannot be revised afterwards, and a later build with
    // different crew data must not be able to re-roll somebody's result.
    const didIt = outcomeFor(bet.day, bet.memberId, bet.questId, bet.chance)
    return { bet, didIt, result: resultOf(bet.side, didIt, bet.worth) }
  })

  return {
    from,
    net: settled.reduce((sum, row) => sum + row.result.net, 0),
    settled,
    open: newestFirst(waiting),
    won: settled.filter((row) => row.result.won).length,
    lost: settled.filter((row) => !row.result.won).length,
  }
}

/**
 * Why the user cannot bet, or null when they can. A refusal without its
 * reason is the thing the photo reviewer was written to avoid, and this is
 * the same shape: the screen prints what came back rather than greying a
 * button out and leaving the user to guess.
 */
export type BetRefusal =
  /** Nothing to bet on today. */
  | 'no-bet'
  /** It has not arrived yet. */
  | 'upcoming'
  /** The window has gone. A bet on a day that already happened is not one. */
  | 'closed'
  /** Already in. One bet per bet, on the terms it was taken at. */
  | 'placed'

export function refusalFor(
  bet: Bet | null,
  mine: PlacedBet | undefined,
): BetRefusal | null {
  if (!bet) return 'no-bet'
  if (mine) return 'placed'
  if (bet.state === 'upcoming') return 'upcoming'
  if (bet.state !== 'open') return 'closed'
  return null
}

/** The row a placed bet becomes: the choice, and the terms it was taken at. */
export function placedFrom(bet: Bet, side: BetSide, at = Date.now()): PlacedBet {
  return {
    betId: bet.id,
    day: bet.day,
    memberId: bet.member.id,
    memberName: bet.member.name,
    questId: bet.quest.id,
    questTitle: bet.quest.title,
    side,
    worth: bet.worth,
    chance: bet.forecast.chance,
    placedAt: at,
  }
}
