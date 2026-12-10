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

/**
 * Plain score order, ties by id.
 *
 * `rank` hands back its first three places reshuffled to span categories,
 * which is right for a list somebody scrolls and wrong as the ground the
 * day is built on: that reshuffle moves when the list's membership moves,
 * so a quest leaving changed the order of places it had nothing to do
 * with. The day spans categories itself, a place at a time, and so wants
 * the order underneath — which only moves when a score does.
 */
const byScore = (ranked: RankedQuest[]): RankedQuest[] =>
  [...ranked].sort(
    (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
  )

/** How many quests of each worth the ranking still has to offer. */
function stock(ranked: RankedQuest[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const { quest } of ranked) {
    counts.set(quest.worth, (counts.get(quest.worth) ?? 0) + 1)
  }
  return counts
}

/** Can this list cover that shape, one quest per place? */
export function canFill(ranked: RankedQuest[], shape: number[]): boolean {
  const left = stock(ranked)
  for (const part of shape) {
    const have = left.get(part) ?? 0
    if (have === 0) return false
    left.set(part, have - 1)
  }
  return true
}

/**
 * Fill a shape from the ranking, dearest place first.
 *
 * Dearest first because the hard end of the pool is the thin end: seven
 * quests in the whole pool are worth five and sixteen are worth two, so
 * whichever place picks last should be the one with most left to pick from.
 * Inside a place the ranking decides, except that a category already on
 * the day steps aside if anything else can take the place — three sleep
 * quests is a correct ranking and a useless day, which is the rule the
 * ranked list's own head has followed since phase 3.
 */
function fill(ranked: RankedQuest[], shape: number[]): RankedQuest[] {
  const order = byScore(ranked)
  const left = [...order]
  const picked: RankedQuest[] = []
  const used = new Set<string>()

  for (const part of [...shape].sort((a, b) => b - a)) {
    const here = left.filter((r) => r.quest.worth === part)
    if (here.length === 0) continue
    const chosen =
      here.find((r) => !used.has(r.quest.category)) ?? here[0]
    picked.push(chosen)
    used.add(chosen.quest.category)
    left.splice(left.indexOf(chosen), 1)
  }

  // Back into score order: the shape decided what each place pays, not
  // which quest the user should see first.
  return picked.sort((a, b) => order.indexOf(a) - order.indexOf(b))
}

/**
 * What is left when the pool cannot make ten any way at all — somebody who
 * has turned down most of the app. Take the best of what is there while it
 * still fits under ten. The day then pays less than ten and says so on
 * screen, which is the honest end of a list this short.
 */
function bestEffort(ranked: RankedQuest[]): RankedQuest[] {
  const picked: RankedQuest[] = []
  let total = 0
  for (const entry of byScore(ranked)) {
    if (total + entry.quest.worth > DAY_WORTH) continue
    picked.push(entry)
    total += entry.quest.worth
  }
  return picked
}

/**
 * The quests the day is made of. Their worths add up to ten whenever the
 * pool can manage it.
 *
 * The shape is drawn from a seeded order over all seven rather than by
 * index into the ones that happen to fit, so turning a quest down moves the
 * day to the next shape in the same order instead of to an unrelated one —
 * the lesson phase 9 learned about the group challenge and phase 11 learned
 * again about the bet.
 */
export function questsForDay(
  ranked: RankedQuest[],
  today: Date,
): RankedQuest[] {
  const order = shuffle(SHAPES, makeRandom(`day-${dayKey(today)}`))
  const shape = order.find((candidate) => canFill(ranked, candidate))
  return shape ? fill(ranked, shape) : bestEffort(ranked)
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
  feedback: Object.fromEntries(
    Object.entries(live.feedback).filter(
      ([, reaction]) => reaction === 'less' || reaction === 'liked',
    ),
  ),
  likedAt: live.likedAt,
})

/** What the day pays if every one of them is finished. */
export const worthOf = (quests: { quest: Quest }[]): number =>
  quests.reduce((sum, { quest }) => sum + quest.worth, 0)
