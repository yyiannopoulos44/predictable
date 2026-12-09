import type { CrewMember, DailyReport, PlacedBet, Quest } from '../data'
import { friendForecaster } from './friendForecast'
import { fillTemplate } from './profileBuilder'
import { makeRandom, shuffle } from './random'
import { stillOpenTo } from './recommenderService'
import { dayStamp } from './reportService'
import { longWeekday } from './story'
import type { FriendForecast, RankContext, RecommenderState } from './types'
import { weekStart } from './wildCard'

/**
 * Two or three times a week, on days nobody picks, the app asks you to put
 * something behind a reading: will this friend finish this quest today?
 *
 * The odds come off `friendForecaster` and nothing else, which is what makes
 * this the one screen in the app where the model's number has a price on it.
 * A 12% friend pays eight times your stake, and if you think the model has
 * them wrong, that is the bet to take.
 *
 * The honest problem is the result. There is no server, Marina is sample
 * data, and nobody can tell you what she did — so the outcome is **drawn
 * from the forecast**, seeded by the bet. That is not a shortcut around the
 * missing half; it is the only arrangement in which the number on the card
 * is true of the thing it describes. Asked over a year, a friend the model
 * reads at 30% does it on about 30% of those days, and the check holds that
 * to within a few points. A mockup that resolved these by coin flip would be
 * printing a percentage it then ignored, which is the exact failure this app
 * is about.
 *
 * Three states and two of the times matter. It arrives in the morning, it
 * closes in the late afternoon — you cannot bet on a day that has already
 * happened — and it resolves in the evening, which is the second
 * notification the user asked for.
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

/** What one bet costs. The same for every bet: the odds are the variable. */
export const STAKE = 20
/**
 * What a new user has to bet with before they have earned anything. Stated
 * on screen rather than arranged quietly: a float nobody mentions is a
 * number the user cannot check.
 */
export const OPENING = 100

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
  /** The reading the odds are taken from, with its own working. */
  forecast: FriendForecast
  /** Decimal odds: a winning side returns the stake times this. */
  odds: Record<BetSide, number>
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
  /** What comes back, stake included. Zero on a loss. */
  returned: number
  /** What it made, which is what the ledger adds up. */
  net: number
}

const dayOf = (from: Date, offset: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset)

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const landing = (seed: string, from: number) =>
  from + Math.floor(makeRandom(seed)() * STEPS) * STEP

/**
 * When a given day's bet arrives, closes and resolves. Read off the day
 * alone, so a bet placed weeks ago can still be told whether its day has
 * answered without rebuilding the day it was placed on.
 */
export const sentAtOn = (day: string) => landing(`bet-sent-${day}`, SENT)
export const closesAtOn = (day: string) => landing(`bet-closes-${day}`, CLOSES)
export const resolvesAtOn = (day: string) => landing(`bet-resolves-${day}`, RESOLVES)

/** Whether that day has answered yet, given the clock. */
export function hasResolved(day: string, now: Date): boolean {
  const today = dayStamp(now)
  if (day !== today) return day < today
  return now.getHours() * 60 + now.getMinutes() >= resolvesAtOn(day)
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

/** Decimal odds on both sides of a chance. */
export function oddsFor(chance: number): Record<BetSide, number> {
  return {
    will: Math.round(100 / chance) / 100,
    wont: Math.round(100 / (1 - chance)) / 100,
  }
}

/**
 * What the two sides imply about the chance, minus one. A bookmaker's book
 * adds up to more than 100% and the difference is their cut; this one is
 * zero but for rounding, and the card says so. There is nothing here to take
 * a cut for.
 */
export const margin = (odds: Record<BetSide, number>) =>
  1 / odds.will + 1 / odds.wont - 1

/** What a winning side returns, stake included. */
export const returnOn = (odds: number, stake = STAKE) => Math.round(odds * stake)

/**
 * What the friend did. Drawn from the forecast and seeded by the bet, so it
 * is the same answer however many times it is asked, and so the chance on
 * the card is a true statement about how often this comes back `true`.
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

/**
 * Today's bet, or null: not every day has one, and an empty crew or an empty
 * pool has nothing to bet about.
 *
 * A day off is not decided here. It is the store's rule, in the one place
 * every other day-off rule lives, because that is where the ledger is read —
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
  state: RecommenderState,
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

  const open = stillOpenTo(state, context)
  if (open.length === 0) return null

  // A seeded order over the pool rather than an index into it. The two are
  // the same until the pool changes, and then they are not: picking by index
  // would reshuffle the whole choice the moment the user turned down some
  // unrelated quest, and the day's bet would quietly become another one.
  const keyed = open
    .map((quest) => ({
      quest,
      key: makeRandom(`bet-what-${day}-${member.id}-${quest.id}`)(),
    }))
    // Ties broken by id, so the choice cannot wobble between renders.
    .sort((a, b) => a.key - b.key || a.quest.id.localeCompare(b.quest.id))
  const quest = keyed[0].quest

  const forecast = friendForecaster.forecast(member, quest)
  const sentAt = sentAtOn(day)
  const closesAt = closesAtOn(day)
  const resolvesAt = resolvesAtOn(day)

  const minutes = at.getHours() * 60 + at.getMinutes()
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
    forecast,
    odds: oddsFor(forecast.chance),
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
 * What a side came to, once the day has answered. The stake is gone either
 * way: a bet you cannot lose is not a bet, which is the whole reason the
 * balance is worth watching.
 *
 * One copy, used by the ledger and by anything else that needs to say what a
 * bet made. Two copies of this arithmetic would be two places for the sign
 * to go the wrong way.
 */
export function resultOf(
  side: BetSide,
  didIt: boolean,
  odds: number,
  stake = STAKE,
): BetResult {
  const won = side === (didIt ? 'will' : 'wont')
  const returned = won ? returnOn(odds, stake) : 0
  return { won, returned, net: returned - stake }
}

/* ------------------------------------------------------------------ *
 * The ledger.
 * ------------------------------------------------------------------ */

/** A bet whose day has answered, with what it came to. */
export type SettledBet = {
  bet: PlacedBet
  didIt: boolean
  result: BetResult
}

export type BetLedger = {
  /** What there is to bet with, right now. */
  balance: number
  /** The float a new user is given, stated rather than arranged quietly. */
  opening: number
  /** Points from the days the user filed. The same points a day scores. */
  earned: number
  /** What settled bets have made, net of what they cost. */
  fromBets: number
  /** Staked on bets their day has not answered yet. Out of the balance. */
  held: number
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
 * The balance, and everything behind it. Derived on every read from the bets
 * placed and the days filed, so there is no total anywhere that can drift
 * away from them — the rule the streak was rewritten under in phase 8.
 *
 * Points are the betting currency because they are already the thing a day
 * pays out. What they are not is the predictability: that is a number about
 * the model being right, and nothing a user bets can touch it. A bet moves
 * points and only points.
 */
export function ledgerFrom(
  placed: PlacedBet[],
  reports: DailyReport[],
  now: Date,
): BetLedger {
  const resolved = placed.filter((bet) => hasResolved(bet.day, now))
  const waiting = placed.filter((bet) => !hasResolved(bet.day, now))

  const settled: SettledBet[] = newestFirst(resolved).map((bet) => {
    // The chance stored with the bet, never a fresh reading: the terms a bet
    // was taken at cannot be revised afterwards, and a later build with
    // different crew data must not be able to re-roll somebody's result.
    const didIt = outcomeFor(bet.day, bet.memberId, bet.questId, bet.chance)
    return {
      bet,
      didIt,
      result: resultOf(bet.side, didIt, bet.odds, bet.stake),
    }
  })

  const earned = reports.reduce((sum, report) => sum + report.points, 0)
  const fromBets = settled.reduce((sum, row) => sum + row.result.net, 0)
  const held = waiting.reduce((sum, bet) => sum + bet.stake, 0)

  return {
    balance: OPENING + earned + fromBets - held,
    opening: OPENING,
    earned,
    fromBets,
    held,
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
  /** Already in. One bet per bet, at the odds it was taken at. */
  | 'placed'
  /** Not enough points behind it. */
  | 'short'

export function refusalFor(
  bet: Bet | null,
  mine: PlacedBet | undefined,
  balance: number,
  stake = STAKE,
): BetRefusal | null {
  if (!bet) return 'no-bet'
  if (mine) return 'placed'
  if (bet.state === 'upcoming') return 'upcoming'
  if (bet.state !== 'open') return 'closed'
  if (balance < stake) return 'short'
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
    stake: STAKE,
    odds: bet.odds[side],
    chance: bet.forecast.chance,
    placedAt: at,
  }
}
