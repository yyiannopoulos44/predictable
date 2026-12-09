import type { CrewMember, Quest } from '../data'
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

const landing = (rand: () => number, from: number) =>
  from + Math.floor(rand() * STEPS) * STEP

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
  const member = shuffle(crew, makeRandom(`bet-who-${days[0]}`))[
    index % crew.length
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
  const sentAt = landing(makeRandom(`bet-sent-${day}`), SENT)
  const closesAt = landing(makeRandom(`bet-closes-${day}`), CLOSES)
  const resolvesAt = landing(makeRandom(`bet-resolves-${day}`), RESOLVES)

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
 * What a placed bet came to, or null while the day has not answered. The
 * stake is gone either way: a bet you cannot lose is not a bet, which is the
 * whole reason the balance is worth watching.
 */
export function settleBet(
  bet: Bet,
  side: BetSide,
  stake = STAKE,
): BetResult | null {
  if (bet.state !== 'settled' || bet.didIt === null) return null
  const won = side === (bet.didIt ? 'will' : 'wont')
  const returned = won ? returnOn(bet.odds[side], stake) : 0
  return { won, returned, net: returned - stake }
}
