import type { Quest } from '../data'
import { dayKey, makeRandom, shuffle } from './random'
import type { RankedQuest, RecommenderState } from './types'

/**
 * The day's quests.
 *
 * A day pays ten, whatever it holds. Every quest is worth two to five, so
 * the day's list is whatever adds up: the shape says how much each place is
 * worth, the ranking says which quest takes it. That is the division of
 * labour here — the shape belongs to the date and nothing the user does can
 * move it, the quests belong to the recommender and a reaction moves them
 * in front of the user.
 */

/** What a day is worth in full, however many quests that takes. */
export const DAY_WORTH = 10

/** The cheapest and dearest a single quest can be. */
export const MIN_WORTH = 2
export const MAX_WORTH = 5

/**
 * Every multiset of worths that adds up to `total`, cheapest part first.
 * For ten there are seven of them, between two places and five — nothing
 * is worth one, so six quests cannot be made to fit.
 */
export function dayShapes(total: number = DAY_WORTH): number[][] {
  const out: number[][] = []
  const walk = (left: number, least: number, parts: number[]) => {
    if (left === 0) {
      out.push([...parts])
      return
    }
    for (let part = least; part <= Math.min(MAX_WORTH, left); part += 1) {
      // A remainder of one can never be spent, so that branch is dead.
      if (left - part === 1) continue
      walk(left - part, part, [...parts, part])
    }
  }
  walk(total, MIN_WORTH, [])
  return out
}

const SHAPES = dayShapes()

/** How many quests of each worth a list still has to offer. */
function stock(quests: Quest[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const quest of quests) {
    counts.set(quest.worth, (counts.get(quest.worth) ?? 0) + 1)
  }
  return counts
}

const fits = (quests: Quest[], shape: number[]): boolean => {
  const left = stock(quests)
  for (const part of shape) {
    const have = left.get(part) ?? 0
    if (have === 0) return false
    left.set(part, have - 1)
  }
  return true
}

/** Can this list cover that shape, one quest per place? */
export const canFill = (ranked: { quest: Quest }[], shape: number[]): boolean =>
  fits(
    ranked.map((entry) => entry.quest),
    shape,
  )

/**
 * Fill a shape from an ordered pool, dearest place first.
 *
 * Dearest first because the hard end of the pool is the thin end: seven
 * quests in the whole pool are worth five and sixteen are worth two, so
 * whichever place picks last should be the one with most left to pick from.
 * Inside a place the order decides, except that a category already on
 * the day steps aside if anything else can take the place — three sleep
 * quests is a correct ranking and a useless day, which is the rule the
 * ranked list's own head has followed since phase 3.
 */
function fill(order: Quest[], shape: number[]): Quest[] {
  const left = [...order]
  const picked: Quest[] = []
  const used = new Set<string>()

  for (const part of [...shape].sort((a, b) => b - a)) {
    const here = left.filter((quest) => quest.worth === part)
    if (here.length === 0) continue
    const chosen = here.find((quest) => !used.has(quest.category)) ?? here[0]
    picked.push(chosen)
    used.add(chosen.category)
    left.splice(left.indexOf(chosen), 1)
  }

  // Back into the pool's own order: the shape decided what each place pays,
  // not which quest the user should see first.
  return picked.sort((a, b) => order.indexOf(a) - order.indexOf(b))
}

/**
 * What is left when the pool cannot make ten any way at all — somebody who
 * has turned down most of the app. Take the best of what is there while it
 * still fits under ten. The day then pays less than ten and says so on
 * screen, which is the honest end of a list this short.
 */
function bestEffort(order: Quest[]): Quest[] {
  const picked: Quest[] = []
  let total = 0
  for (const quest of order) {
    if (total + quest.worth > DAY_WORTH) continue
    picked.push(quest)
    total += quest.worth
  }
  return picked
}

/**
 * A day built out of an ordered pool: the shape belongs to the date, the
 * quests to whatever order was handed in.
 *
 * The shape is drawn from a seeded order over all seven rather than by
 * index into the ones that happen to fit, so turning a quest down moves the
 * day to the next shape in the same order instead of to an unrelated one —
 * the lesson phase 9 learned about the group challenge and phase 11 learned
 * again about the bet.
 *
 * It takes the day as a stamp rather than a `Date` because the crew's days
 * are built from stamps the week hands out, and two ways of saying which
 * day it is would eventually disagree about one.
 */
export function dayFrom(order: Quest[], day: string): Quest[] {
  const shapes = shuffle(SHAPES, makeRandom(`day-${day}`))
  const shape = shapes.find((candidate) => fits(order, candidate))
  return shape ? fill(order, shape) : bestEffort(order)
}

/**
 * The quests the day is made of, in the ranking's own order. Their worths
 * add up to ten whenever the pool can manage it.
 *
 * The order handed to `dayFrom` is plain score order, ties by id. `rank`
 * hands back its first three places reshuffled to span categories, which is
 * right for a list somebody scrolls and wrong as the ground the day is built
 * on: that reshuffle moves when the list's membership moves, so a quest
 * leaving changed the order of places it had nothing to do with. The day
 * spans categories itself, a place at a time, and so wants the order
 * underneath — which only moves when a score does.
 */
export function questsForDay(
  ranked: RankedQuest[],
  today: Date,
): RankedQuest[] {
  const order = [...ranked].sort(
    (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
  )
  const chosen = new Set(
    dayFrom(
      order.map((entry) => entry.quest),
      dayKey(today),
    ).map((quest) => quest.id),
  )
  return order.filter((entry) => chosen.has(entry.quest.id))
}

/**
 * The state the day's list is chosen from: what the recommender knew this
 * morning, carrying only what takes a quest off the day.
 *
 * Two things would otherwise move the day under the user's own finger.
 *
 * Taste, because reacting to a quest moves it and taste moves the ranking:
 * measured over two hundred days, a quarter of the reactions re-picked a
 * place the user had not touched. What the tap moved is waiting tomorrow,
 * where the day is built from it.
 *
 * And finishing one. A finished quest leaves the pool for a week, so the
 * day would have refilled its place and asked for ten all over again —
 * ten points a quest, as often as the user liked. Today's `doneAt` is left
 * behind here, which keeps the quest on the day it belongs to, and the
 * reactions that come through are only the two that mean "not this one":
 * turning it down, and saving it for another day. The rest are signals
 * about tomorrow, and tomorrow is where they are read.
 */
export const selectionState = (
  morning: RecommenderState,
  live: RecommenderState,
): RecommenderState => ({
  ...morning,
  // The morning's standing first, then today's answers on top, and only
  // the two that mean "not this one" from either. Reading today's alone
  // did not merely ignore a 'more' — it erased what the quest had been
  // standing on. A like that had come round is on the day because it is
  // still marked 'liked'; pressing "more like this" on it wrote 'more'
  // over that, the returning-like bonus went with it, and the quest the
  // user had just asked for more of fell off the day. Taking the last
  // entry per quest keeps today's answer where today gave one.
  feedback: Object.fromEntries(
    [...Object.entries(morning.feedback), ...Object.entries(live.feedback)].filter(
      ([, reaction]) => reaction === 'less' || reaction === 'liked',
    ),
  ),
  likedAt: live.likedAt,
})

/** What the day pays if every one of them is finished. */
export const worthOf = (quests: { quest: Quest }[]): number =>
  quests.reduce((sum, { quest }) => sum + quest.worth, 0)
