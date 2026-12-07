import { checks } from './harness'
import { CREW } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { questRecommender } from '../src/services/recommenderService'

/**
 * "Do it with Despina." The card names a person and a quest, so the pair has
 * to be one that person actually did, and it has to hold still for the day:
 * a suggestion that changes while you are deciding is not a suggestion.
 */
const { assert } = checks('pair')

const base = questRecommender.initialState(null)
const on = (today: Date) => {
  const context = {
    today,
    predictions: predictionEngine.predictionsFor(today, null),
    crew: CREW,
  }
  const ranked = questRecommender.rank(base, context)
  return { ranked, pair: questRecommender.pairFor(ranked, context) }
}

console.log('\n1. the pair is real, and near the top')

let offered = 0
for (let i = 0; i < 21; i++) {
  const { ranked, pair } = on(new Date(2026, 11, 8 + i))
  if (!pair) continue
  offered++
  assert(
    `day ${i}: ${pair.friend.name} has actually done "${pair.quest.id}"`,
    pair.friend.lovedQuests.includes(pair.quest.id),
  )
  const where = ranked.findIndex((r) => r.quest.id === pair.quest.id)
  assert(
    `day ${i}: the pair is one of the ten the model was going to suggest anyway`,
    where >= 0 && where < 10,
    `#${where + 1}`,
  )
}
assert('a pair is offered on most days', offered >= 15, `${offered} of 21`)

console.log('\n2. it holds still for the day, and moves overnight')

const day = new Date(2026, 11, 8)
const first = on(day).pair
const again = on(day).pair
assert('the same day gives the same pair', first?.quest.id === again?.quest.id)
assert('and the same friend', first?.friend.id === again?.friend.id)

const over = new Set<string>()
for (let i = 0; i < 21; i++) {
  const { pair } = on(new Date(2026, 11, 8 + i))
  if (pair) over.add(`${pair.friend.id}/${pair.quest.id}`)
}
assert('three weeks do not offer one pair over and over', over.size >= 5, `${over.size}`)

console.log('\n3. with nobody around there is no pair')

const today = new Date(2026, 11, 8)
const context = { today, predictions: predictionEngine.predictionsFor(today, null), crew: [] }
assert(
  'an empty crew offers nobody',
  questRecommender.pairFor(questRecommender.rank(base, context), context) === null,
)
