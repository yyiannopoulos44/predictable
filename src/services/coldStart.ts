import { CATEGORIES, QUESTS, type Category, type Quest } from '../data'
import type { ColdStart, UserProfile } from '../data'
import { isPossibleFor, learnFrom, questRecommender } from './recommenderService'
import { makeRandom } from './random'

/**
 * How many quests the deck asks about. Ten is the most people will sit
 * through before the app has given them anything, and six categories need
 * at least six cards to be represented at all.
 */
export const DECK_SIZE = 10

/**
 * The deck: one quest from every category first, then the rest filled in,
 * so the user's first impression of the app is its whole range rather than
 * four sleep quests. Seeded by the profile, so reloading mid-deck shows the
 * same cards and the step can be demonstrated twice the same way.
 *
 * Nothing impossible for this person is ever asked about: there is no point
 * learning that somebody dislikes a quest they would never be offered.
 */
export function coldStartDeck(profile: UserProfile | null): Quest[] {
  const pool = QUESTS.filter((q) => isPossibleFor(q, profile))
  const rand = makeRandom(`cold-${profile?.createdAt ?? 0}`)

  // Shuffle inside each category, then take one from each in turn.
  const byCategory = new Map<Category, Quest[]>()
  for (const category of CATEGORIES) {
    const quests = pool.filter((q) => q.category === category)
    byCategory.set(category, shuffle(quests, rand))
  }

  const picked: Quest[] = []
  while (picked.length < DECK_SIZE) {
    let tookOne = false
    for (const category of CATEGORIES) {
      if (picked.length >= DECK_SIZE) break
      const next = byCategory.get(category)?.shift()
      if (next) {
        picked.push(next)
        tookOne = true
      }
    }
    // Every category is exhausted; a bigger deck than the pool is all there is.
    if (!tookOne) break
  }

  // Dealt out in category order they would read as a list of lists.
  return shuffle(picked, rand)
}

/** Fisher–Yates, on a copy, driven by the seeded generator. */
function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** What the deck learned, as a before and after on the taste profile. */
export type ColdStartSummary = {
  /** Categories that moved, strongest first. Empty when nothing was swiped. */
  moved: { category: Category; before: number; after: number }[]
  kept: number
  passed: number
}

/**
 * The reading of the swipes, for the screen that shows the user what their
 * ten answers did. The app argues that a number with no reasoning behind it
 * deserves distrust, so the cold start has to show its own working too.
 */
export function summariseColdStart(
  profile: UserProfile | null,
  swipes: ColdStart,
): ColdStartSummary {
  // The starting point without the swipes, to compare against.
  const before = questRecommender.initialState(
    profile ? { ...profile, coldStart: undefined } : profile,
  )

  let after = before
  for (const [questId, feedback] of Object.entries(swipes)) {
    const quest = QUESTS.find((q) => q.id === questId)
    if (quest) after = learnFrom(after, quest, feedback)
  }

  const moved = CATEGORIES.map((category) => ({
    category,
    before: before.taste[category],
    after: after.taste[category],
  }))
    .filter((m) => Math.abs(m.after - m.before) > 0.001)
    .sort(
      (a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before),
    )

  const values = Object.values(swipes)
  return {
    moved,
    kept: values.filter((v) => v === 'more').length,
    passed: values.filter((v) => v === 'less').length,
  }
}
