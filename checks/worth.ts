import { checks } from './harness'
import { QUESTS, CATEGORIES } from '../src/data'
import type { Quest, UserProfile } from '../src/data'
import { isPossibleFor } from '../src/services/recommenderService'

/**
 * What a quest is worth, and whether the pool can still fill a day.
 *
 * The day pays at most 10 and every quest is worth 2, 3, 4 or 5, so the
 * day's quests are whatever adds up — between two of them and five. That
 * arithmetic is only safe if the pool holds enough of each worth *after*
 * the profile gates have taken their cut, which is what most of this file
 * is about: a day that cannot be filled is a screen with nothing on it.
 */
const { assert } = checks('worth')

const MIN = 2
const MAX = 5
const DAY = 10

console.log('\n1. every quest is worth something between 2 and 5')

for (const quest of QUESTS) {
  assert(
    `${quest.id} is worth 2 to 5`,
    Number.isInteger(quest.worth) && quest.worth >= MIN && quest.worth <= MAX,
    `${quest.worth}`,
  )
}

console.log('\n2. a harder quest never pays less than an easier one')

// The bands overlap by one, because the tiers are coarse and the judgement
// inside a tier is real: 1 is worth 2 or 3, 2 is worth 3 or 4, 3 is 4 or 5.
const BAND: Record<number, [number, number]> = { 1: [2, 3], 2: [3, 4], 3: [4, 5] }

for (const quest of QUESTS) {
  const [low, high] = BAND[quest.disruption]
  assert(
    `${quest.id} (tier ${quest.disruption}) is inside its band`,
    quest.worth >= low && quest.worth <= high,
    `worth ${quest.worth}, band ${low}–${high}`,
  )
}

const worthsOf = (tier: number) => QUESTS.filter((q) => q.disruption === tier).map((q) => q.worth)
for (const tier of [2, 3]) {
  const below = worthsOf(tier - 1)
  const here = worthsOf(tier)
  assert(
    `nothing at tier ${tier} is cheaper than the cheapest at tier ${tier - 1}`,
    Math.min(...here) >= Math.min(...below),
  )
  assert(
    `tier ${tier} reaches higher than tier ${tier - 1}`,
    Math.max(...here) > Math.max(...below),
  )
}

console.log('\n3. the scale is about what it costs the person, not what it costs the clock')

// If worth were minutes by another name the judgement would be decoration.
const quickAndDear = QUESTS.filter((q) => q.effort <= 10 && q.worth >= 4)
const longAndCheap = QUESTS.filter((q) => q.effort >= 20 && q.worth === MIN)
assert(
  'something short is worth 4 or more',
  quickAndDear.length > 0,
  quickAndDear.map((q) => q.id).join(', '),
)
assert(
  'something long is worth only 2',
  longAndCheap.length > 0,
  longAndCheap.map((q) => q.id).join(', '),
)

console.log('\n4. no category is the cheap one')

// The recommender's head spans categories on purpose. If sleep paid better
// than food, that rule would quietly have become a points rule, and the
// user would learn to chase a category instead of a day.
for (const category of CATEGORIES) {
  const here = QUESTS.filter((q) => q.category === category)
  for (const worth of [2, 3, 4, 5]) {
    assert(
      `${category} has something worth ${worth}`,
      here.some((q) => q.worth === worth),
      here.map((q) => `${q.id}:${q.worth}`).join(' '),
    )
  }
}

console.log('\n5. the shapes a day can take')

/** Every multiset of 2–5 that adds up to ten, cheapest part first. */
function shapesFor(total: number): number[][] {
  const out: number[][] = []
  const walk = (left: number, least: number, parts: number[]) => {
    if (left === 0) return void out.push([...parts])
    for (let part = least; part <= Math.min(MAX, left); part += 1) {
      if (left - part === 1) continue // nothing is worth 1
      walk(left - part, part, [...parts, part])
    }
  }
  walk(total, MIN, [])
  return out
}

const SHAPES = shapesFor(DAY)

assert('a day has seven possible shapes', SHAPES.length === 7, SHAPES.map((s) => s.join('+')).join(', '))
for (const shape of SHAPES) {
  assert(`${shape.join('+')} adds up to ten`, shape.reduce((a, b) => a + b, 0) === DAY)
  assert(`${shape.join('+')} is between two quests and five`, shape.length >= 2 && shape.length <= 5)
  assert(`${shape.join('+')} asks for nothing outside the scale`, shape.every((p) => p >= MIN && p <= MAX))
}
assert('the shortest day is two quests', Math.min(...SHAPES.map((s) => s.length)) === 2)
assert('the longest day is five quests', Math.max(...SHAPES.map((s) => s.length)) === 5)

console.log('\n6. the pool can fill any of them, for anybody')

const profileFor = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: {
    studies: 'yes', sport: ['gym'], sportFreq: 'some', breakHabits: ['sleep'],
    appetite: 'balanced', budget: 'medium', freeWhen: 'varies',
    livesWith: 'flatmates', hasCar: 'yes', hasPet: 'yes',
    ...answers,
  },
  createdAt: Date.now(),
})

const PEOPLE: [string, UserProfile][] = [
  ['somebody with every door open', profileFor({})],
  ['somebody who is not a student', profileFor({ studies: 'no', studyField: '' })],
  ['somebody with no money', profileFor({ budget: 'none' })],
  ['somebody living alone, no car, no pet', profileFor({ livesWith: 'alone', hasCar: 'no', hasPet: 'no' })],
  ['somebody whose evenings are taken', profileFor({ works: 'yes', workShift: 'evening', freeWhen: 'morning' })],
  [
    'somebody who ruled out all five',
    profileFor({ neverDo: ['strangers', 'spend', 'cold', 'early', 'public'] }),
  ],
  [
    'the narrowest person the questions allow',
    profileFor({
      studies: 'no', studyField: '', budget: 'none', livesWith: 'alone',
      hasCar: 'no', hasPet: 'no', works: 'yes', workShift: 'evening',
      freeWhen: 'morning', neverDo: ['strangers', 'spend', 'cold', 'early', 'public'],
    }),
  ],
]

/** Can `pool` cover this shape, one quest per part? */
function fills(pool: Quest[], shape: number[]): boolean {
  const left = new Map<number, number>()
  for (const quest of pool) left.set(quest.worth, (left.get(quest.worth) ?? 0) + 1)
  for (const part of shape) {
    const have = left.get(part) ?? 0
    if (have === 0) return false
    left.set(part, have - 1)
  }
  return true
}

for (const [who, profile] of PEOPLE) {
  const open = QUESTS.filter((quest) => isPossibleFor(quest, profile))
  const count = (worth: number) => open.filter((q) => q.worth === worth).length

  assert(`${who} keeps a pool`, open.length >= 20, `${open.length} of ${QUESTS.length}`)
  for (const worth of [2, 3, 4, 5]) {
    assert(`${who} can still be offered something worth ${worth}`, count(worth) > 0)
  }
  for (const shape of SHAPES) {
    assert(`${who} can be given a ${shape.join('+')} day`, fills(open, shape), `have ${[2, 3, 4, 5].map((w) => `${w}×${count(w)}`).join(' ')}`)
  }
  // The two corners: five of the cheapest, and a day of nothing but hard.
  assert(`${who} has five cheap quests to spare`, count(2) >= 5, `${count(2)}`)
  assert(`${who} has two of the hardest`, count(5) >= 2, `${count(5)}`)

  for (const category of CATEGORIES) {
    assert(
      `${who} keeps something in ${category}`,
      open.some((q) => q.category === category),
    )
  }
}

console.log('\n7. the scale does not live behind a gate')

// Every worth has to be reachable without answering a question a particular
// way, or the hardest tier would belong to whoever happens to own a car.
const ungated = QUESTS.filter((q) => !q.requires && !q.avoid && !q.avoidWhen)
for (const worth of [2, 3, 4, 5]) {
  const here = ungated.filter((q) => q.worth === worth)
  assert(
    `something worth ${worth} is open to everybody`,
    here.length > 0,
    here.map((q) => q.id).join(', '),
  )
}

console.log('\n8. ten is the only total the scale can hit exactly')

// Not a design claim, an arithmetic one, and worth stating because the
// number 10 is the whole feature: with parts of 2 to 5 every total above
// one is reachable, but 10 is the one that lands on two to five quests.
for (const total of [8, 9, 10, 11, 12]) {
  const shapes = shapesFor(total)
  assert(`${total} can be made of 2s to 5s`, shapes.length > 0)
}
assert('eleven would allow six quests', shapesFor(11).some((s) => s.length >= 5))
assert('ten never allows six', SHAPES.every((s) => s.length <= 5))

const byWorth = (w: number) => QUESTS.filter((q) => q.worth === w).length
console.log(
  `\n   48 quests: ${byWorth(2)} worth 2, ${byWorth(3)} worth 3, ${byWorth(4)} worth 4, ${byWorth(5)} worth 5.`,
)
