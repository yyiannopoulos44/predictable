import { checks } from './harness'
import { PREDICTION_SEEDS, QUESTS } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { questForPrediction, questRecommender } from '../src/services/recommenderService'

/**
 * The join between the two halves of the app. A prediction nothing can break
 * is a dare with no way to take it, and that is the one thing this game
 * cannot afford to put in front of somebody.
 */
const { assert } = checks('links')

console.log('\n1. every prediction has something that breaks it')

for (const seed of PREDICTION_SEEDS) {
  const breakers = QUESTS.filter((q) => q.breaks.includes(seed.id))
  assert(
    `"${seed.id}" has a quest aimed at it`,
    breakers.length > 0,
    seed.statement,
  )
}

console.log('\n2. and the app can find it on the day')

const base = questRecommender.initialState(null)
let days = 0
for (let i = 0; i < 30; i++) {
  const today = new Date(2026, 11, 8 + i)
  const predictions = predictionEngine.predictionsFor(today, null)
  const ranked = questRecommender.rank(base, { today, predictions, crew: [] })
  days++
  for (const prediction of predictions) {
    assert(
      `day ${i}: "${prediction.id}" is offered a way out`,
      questForPrediction(ranked, prediction.id) !== null,
      prediction.statement,
    )
  }
  // The card that says "breaks today's guess" has to be able to say it.
  assert(
    `day ${i}: at least one quest is marked as breaking today`,
    ranked.some((r) => r.breaksToday !== undefined),
  )
}
assert('a month of days was walked', days === 30, `${days}`)

console.log('\n3. the personal predictions join up too')

// Yesterday's answers become predictions with their own ids. If those ids
// are not in the quest pool's `breaks`, the first day a new user sees is
// the one day nothing is aimed at.
const personalIds = new Set(
  PREDICTION_SEEDS.filter((s) => s.personal).map((s) => s.id),
)
for (const id of personalIds) {
  assert(
    `the personal seed "${id}" is breakable`,
    QUESTS.some((q) => q.breaks.includes(id)),
  )
}
