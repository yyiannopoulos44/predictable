import { checks } from './harness'
import { CATEGORIES, QUESTS } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { questRecommender } from '../src/services/recommenderService'

/** The number of places the service re-orders for category spread. */
const DIVERSE_HEAD = 3

/** Was this quest already taken by an earlier head place? */
const inHead = (
  ranked: ReturnType<typeof questRecommender.rank>,
  r: ReturnType<typeof questRecommender.rank>[number],
  before: number,
) => ranked.slice(0, before).some((h) => h.quest.id === r.quest.id)

/**
 * What the list looks like, as opposed to what is in it. A recommender that
 * is right and boring has failed at the only thing this app is for: three
 * variations on "go for a walk" is the routine the user came here to break.
 */
const { assert } = checks('variety')

const base = questRecommender.initialState(null)
const contextOn = (today: Date) => ({
  today,
  predictions: predictionEngine.predictionsFor(today, null),
  crew: [],
})
const rankOn = (today: Date) => questRecommender.rank(base, contextOn(today))

console.log('\n1. the top of the list is not all one thing')

for (let i = 0; i < 21; i++) {
  const today = new Date(2026, 11, 8 + i)
  const head = rankOn(today).slice(0, 3)
  const spread = new Set(head.map((r) => r.quest.category))
  assert(
    `day ${i}: the first three come from more than one category`,
    spread.size >= 2,
    head.map((r) => r.quest.category).join(', '),
  )
}

console.log('\n2. the whole list is always there to scroll')

for (let i = 0; i < 21; i++) {
  const today = new Date(2026, 11, 8 + i)
  const ranked = rankOn(today)
  assert(`day ${i}: nothing was dropped`, ranked.length === QUESTS.length,
    `${ranked.length} of ${QUESTS.length}`)
    // Only from DIVERSE_HEAD on. The first three places are deliberately
    // re-ordered to span categories, so a purely score-sorted list would mean
    // that rule had stopped working.
    const tail = ranked.slice(DIVERSE_HEAD)
    assert(
      `day ${i}: the list is sorted below the head`,
      tail.every((r, n) => n === 0 || tail[n - 1].score >= r.score),
    )
    // And the head is not arbitrary either: each place takes the best-scoring
    // quest of a category the places above it have not used. Anything it
    // stepped over must be a category already spoken for, or the re-order is
    // quietly demoting quests that earned their place.
    const byScore = [...ranked].sort(
      (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
    )
    const used = new Set<string>()
    let greedy = true
    for (let place = 0; place < DIVERSE_HEAD; place++) {
      const picked = ranked[place]
      const above = byScore.findIndex((r) => r.quest.id === picked.quest.id)
      if (
        byScore
          .slice(0, above)
          .some((r) => !used.has(r.quest.category) && !inHead(ranked, r, place))
      ) {
        greedy = false
      }
      used.add(picked.quest.category)
    }
    assert(`day ${i}: the head takes the best of each new category`, greedy)
  assert(`day ${i}: every quest says why it is where it is`, ranked.every((r) => r.why.trim().length > 0))
}

console.log('\n3. the same day ranks the same, a different day does not')

const day = new Date(2026, 11, 8)
const once = rankOn(day).map((r) => r.quest.id).join()
const twice = rankOn(day).map((r) => r.quest.id).join()
assert('asking twice on one day gives one answer', once === twice)

let moved = 0
for (let i = 1; i < 14; i++) {
  const other = rankOn(new Date(2026, 11, 8 + i)).map((r) => r.quest.id).join()
  if (other !== once) moved++
}
assert('the list is not the same every day', moved >= 10, `${moved} of 13 days differed`)

console.log('\n4. every category reaches the top on some day')

const reached = new Set<string>()
for (let i = 0; i < 60; i++) {
  for (const r of rankOn(new Date(2026, 11, 8 + i)).slice(0, 5)) {
    reached.add(r.quest.category)
  }
}
for (const category of CATEGORIES) {
  assert(`${category} makes the top five on some day in two months`, reached.has(category))
}
