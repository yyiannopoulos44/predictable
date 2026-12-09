import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import type { CrewMember, Quest } from '../src/data'
import { friendForecaster } from '../src/services'
import {
  FORECAST_BASE,
  FORECAST_CEILING,
  FORECAST_FLOOR,
  FORECAST_FULL_WEIGHT,
} from '../src/services/friendForecast'

/**
 * Reading a friend. This is the number the bets' odds are taken from, so the
 * properties here are about it being arguable rather than about it being
 * right — there is no right. What has to hold is that each signal pushes the
 * way the card says it does, that thin evidence costs the reading its swing,
 * and that the sample crew and the pool between them can still produce a bet
 * worth taking. A forecaster that answered 50% to everything would render
 * perfectly and make every odds line identical.
 */
const { assert } = checks('forecast')

const forecast = (m: CrewMember, q: Quest) => friendForecaster.forecast(m, q)
const quest = (id: string) => QUESTS.find((q) => q.id === id)!
const member = (id: string) => CREW.find((m) => m.id === id)!

const every = CREW.flatMap((m) =>
  QUESTS.map((q) => ({ m, q, f: forecast(m, q) })),
)

console.log('\n1. the number itself')

for (const { m, q, f } of every) {
  assert(
    `${m.name} on "${q.title}" is a chance, not a certainty`,
    f.chance > 0 && f.chance < 1,
    `${f.chance}`,
  )
  assert(
    `${m.name} on "${q.title}" stays inside the bounds`,
    f.chance >= FORECAST_FLOOR && f.chance <= FORECAST_CEILING,
    `${f.chance}`,
  )
  assert(
    `${m.name} on "${q.title}" is a whole percentage`,
    Number.isInteger(Math.round(f.chance * 1000) / 10),
    `${f.chance}`,
  )
  assert(
    `${m.name} on "${q.title}" names what it is about`,
    f.memberId === m.id && f.questId === q.id,
  )
}

console.log('\n2. the same pair always reads the same way')

// A forecast that moved between two renders of one bet would be a bookmaker
// changing the odds after the bet was placed.
for (const { m, q, f } of every.slice(0, 40)) {
  assert(
    `${m.name} on "${q.title}" twice is the same reading`,
    JSON.stringify(forecast(m, q)) === JSON.stringify(f),
  )
}

console.log('\n3. each signal pushes the way the card says')

const withoutHistory = (m: CrewMember, q: Quest): CrewMember => ({
  ...m,
  lovedQuests: m.lovedQuests.filter((id) => id !== q.id),
})
const withHistory = (m: CrewMember, q: Quest): CrewMember => ({
  ...m,
  lovedQuests: [...m.lovedQuests.filter((id) => id !== q.id), q.id],
})

let doneRaised = 0
for (const m of CREW) {
  for (const id of m.lovedQuests) {
    const q = QUESTS.find((x) => x.id === id)
    if (!q) continue
    doneRaised += 1
    assert(
      `${m.name} having done "${q.title}" reads higher than not having`,
      forecast(m, q).chance > forecast(withoutHistory(m, q), q).chance,
    )
  }
}
assert('and the crew have actually done things', doneRaised > 20, `${doneRaised}`)

for (const m of CREW) {
  const q = quest('lights-out')
  const inRoutine: CrewMember = { ...m, routine: [q.category] }
  const offRoutine: CrewMember = {
    ...m,
    routine: m.routine.filter((c) => c !== q.category),
  }
  if (offRoutine.routine.length === 0) continue
  assert(
    `"${q.title}" reads higher for ${m.name} when it is their part of the day`,
    forecast(inRoutine, q).chance > forecast(offRoutine, q).chance,
  )
}

const easy = QUESTS.filter((q) => q.disruption === 1)
const hard = QUESTS.filter((q) => q.disruption === 3)
assert('the pool has quests at both ends of the tier', easy.length > 5 && hard.length > 5)
for (const m of CREW) {
  const q = hard[0]
  const asEasy: Quest = { ...q, disruption: 1 }
  assert(
    `the hardest tier reads lower for ${m.name} than the same quest would easy`,
    forecast(m, q).chance < forecast(m, asEasy).chance,
  )
}

// The one signal that is about the two of them together: the same hard quest
// costs a readable person more than it costs an unreadable one.
const readable: CrewMember = { ...member('nefeli'), predictability: 90 }
const unreadable: CrewMember = { ...member('nefeli'), predictability: 40 }
assert(
  'a hard quest reads lower for the person the model already has right',
  forecast(readable, hard[0]).chance < forecast(unreadable, hard[0]).chance,
)

console.log('\n4. thin evidence loses its swing')

const strong = quest('lights-out')
const believer = withHistory(member('nefeli'), strong)
const near = (days: number) =>
  Math.abs(forecast({ ...believer, daysTracked: days }, strong).chance - FORECAST_BASE)

assert('twelve days reads nearer a coin flip than forty-one', near(12) < near(41))
assert('and one day reads nearer still', near(1) < near(12))
assert(
  'a month of evidence is the whole swing',
  near(FORECAST_FULL_WEIGHT) === near(FORECAST_FULL_WEIGHT * 3),
)
assert(
  'and the pull-back is only ever toward the middle, never past it',
  forecast({ ...believer, daysTracked: 1 }, strong).chance >= FORECAST_BASE - 0.01 &&
    forecast(believer, strong).chance >= FORECAST_BASE,
)
assert(
  'somebody the app barely knows is still in the crew',
  CREW.some((m) => m.daysTracked < FORECAST_FULL_WEIGHT),
)
assert(
  'and somebody it knows well is too',
  CREW.some((m) => m.daysTracked >= FORECAST_FULL_WEIGHT),
)

console.log('\n5. the weights say what moved it')

for (const { m, q, f } of every) {
  const sum = f.signals.reduce((t, s) => t + s.weight, 0)
  assert(
    `${m.name} on "${q.title}": the weights are a whole`,
    Math.abs(sum - 1) < 1e-9,
    `${sum}`,
  )
  assert(
    `${m.name} on "${q.title}": nothing weighs less than nothing`,
    f.signals.every((s) => s.weight >= 0),
  )
  assert(
    `${m.name} on "${q.title}": every signal says what it read`,
    f.signals.every((s) => s.label.length > 0 && s.detail.endsWith('.')),
  )
  assert(
    `${m.name} on "${q.title}": the three readings are all there`,
    f.signals.length === (f.trust < 1 ? 4 : 3),
    `${f.signals.length} with trust ${f.trust}`,
  )
  assert(
    `${m.name} on "${q.title}": the thin-evidence line appears only when it is thin`,
    f.signals.some((s) => s.label.endsWith('days tracked')) === f.trust < 1,
  )
}

console.log('\n6. the reason is a sentence about this person')

for (const { m, q, f } of every) {
  assert(
    `${m.name} on "${q.title}": the reason names them`,
    f.reason.startsWith(m.name),
    f.reason,
  )
  assert(
    `${m.name} on "${q.title}": it ends as a sentence`,
    f.reason.trim().endsWith('.'),
    f.reason,
  )
  assert(
    `${m.name} on "${q.title}": nothing is left unfilled`,
    !f.reason.includes('{') && !f.reason.includes('undefined'),
    f.reason,
  )
}

// "but" is the tell that the two strongest things disagreed, which is most of
// the readings worth betting on.
const bothWays = every.filter(({ f }) => f.reason.includes(', but '))
const oneWay = every.filter(({ f }) => f.reason.includes(', and '))
assert('some readings pull both ways', bothWays.length > 10, `${bothWays.length}`)
assert('and some pull one way', oneWay.length > 10, `${oneWay.length}`)
assert(
  'a both-ways reading really has evidence on both sides',
  bothWays.every(({ m, q }) => {
    const done = m.lovedQuests.includes(q.id)
    const inRoutine = m.routine.includes(q.category)
    const breaks = q.disruption > 1
    return [done, inRoutine, !breaks].some(Boolean) && [!done, !inRoutine, breaks].some(Boolean)
  }),
)

const wellBack = every.filter(({ f }) => f.reason.includes('pulled well back'))
const slightly = every.filter(({ f }) => f.reason.includes('pulled slightly back'))
assert('the thin crew get the stronger caveat', wellBack.length > 0)
assert('and the nearly-known crew get the milder one', slightly.length > 0)
assert(
  'nobody with a full month of evidence is told the reading is thin',
  every
    .filter(({ m }) => m.daysTracked >= FORECAST_FULL_WEIGHT)
    .every(({ f }) => !f.reason.includes('coin flip')),
)
assert(
  'only somebody short of a month is ever told the reading is thin',
  [...wellBack, ...slightly].every(({ m }) => m.daysTracked < FORECAST_FULL_WEIGHT),
)
// The band is set by how far the pull-back actually moved the number, which
// is not the same as who it was about: the same twenty-three days of Despina
// barely touch a reading that was already near a coin flip. So the property
// is within a person, not across them.
const strength = (chance: number) => Math.abs(chance - FORECAST_BASE)
for (const m of CREW) {
  const mine = every.filter((e) => e.m.id === m.id)
  const strongly = mine.filter(({ f }) => f.reason.includes('pulled well back'))
  const mildly = mine.filter(({ f }) => f.reason.includes('pulled slightly back'))
  if (strongly.length === 0 || mildly.length === 0) continue
  assert(
    `${m.name}'s stronger caveat goes to the stronger readings`,
    Math.min(...strongly.map(({ f }) => strength(f.chance))) >
      Math.max(...mildly.map(({ f }) => strength(f.chance))),
  )
}

console.log('\n7. the crew and the pool can produce a bet worth taking')

const all = every.map(({ f }) => f.chance)
assert('somebody is unlikely to do something', Math.min(...all) < 0.2, `${Math.min(...all)}`)
assert('somebody is very likely to', Math.max(...all) > 0.8, `${Math.max(...all)}`)
assert(
  'and the middle is populated too',
  all.filter((c) => c > 0.4 && c < 0.6).length > 10,
)
assert(
  'the readings are not all the same number',
  new Set(all).size > 20,
  `${new Set(all).size} distinct`,
)
assert(
  'every member of the crew can be read both ways',
  CREW.every((m) => {
    const theirs = QUESTS.map((q) => forecast(m, q).chance)
    return Math.min(...theirs) < 0.45 && Math.max(...theirs) > 0.55
  }),
)

console.log('\n8. the bounds, and the one input this service does not author')

// Every plausible member against every tier, which is a far wider grid than
// the five people in the data. The floor is reachable by a real reading —
// the most readable person in the world, asked for the hardest tier of
// something they have never done and that is nothing to do with their day —
// and that corner is exactly what it is for. The ceiling is not reachable at
// all, and that is the more interesting half: nothing the model can read
// about somebody makes them a certainty.
let grid = 0
let onTheFloor = 0
for (const predictability of [0, 25, 48, 71, 100]) {
  for (const daysTracked of [1, 12, 30, 400]) {
    for (const done of [true, false]) {
      for (const inRoutine of [true, false]) {
        for (const disruption of [1, 2, 3]) {
          const q: Quest = { ...quest('long-way'), disruption }
          const m: CrewMember = {
            ...member('nefeli'),
            predictability,
            daysTracked,
            lovedQuests: done ? [q.id] : [],
            routine: inRoutine ? [q.category] : ['study'],
          }
          const { chance } = forecast(m, q)
          grid += 1
          if (chance === FORECAST_FLOOR) onTheFloor += 1
          assert(
            `pred ${predictability}, ${daysTracked} days, d${disruption}: it is a chance, not a verdict`,
            chance > 0 && chance < 1,
            `${chance}`,
          )
          assert(
            `pred ${predictability}, ${daysTracked} days, d${disruption}: nothing reads as a certainty`,
            chance < FORECAST_CEILING,
            `${chance}`,
          )
          assert(
            `pred ${predictability}, ${daysTracked} days, d${disruption}: and nothing reads below the floor`,
            chance >= FORECAST_FLOOR,
            `${chance}`,
          )
        }
      }
    }
  }
}
assert('the grid is wider than the crew', grid > CREW.length * 3, `${grid}`)
assert(
  'the hardest corner of it is what the floor is for',
  onTheFloor > 0 && onTheFloor < grid / 10,
  `${onTheFloor} of ${grid}`,
)

// And the case the clamp is actually for. The crew is the one thing here
// that is not authored in this file: a member could arrive from a server, or
// from a migration that got a scale wrong, and a bet still has to be
// makeable on whatever comes back.
const nonsense: CrewMember = {
  ...member('nefeli'),
  predictability: 400,
  lovedQuests: [],
  routine: ['study'],
}
const floored = forecast(nonsense, { ...hard[0], disruption: 3 }).chance
assert('nonsense is brought back to the floor', floored === FORECAST_FLOOR, `${floored}`)
assert('which is still a chance, not a no', floored > 0)
const absurd: CrewMember = { ...nonsense, predictability: -400, lovedQuests: [hard[0].id], routine: [hard[0].category] }
const capped = forecast(absurd, hard[0]).chance
assert(
  'and nonsense the other way is held at the ceiling rather than at 1',
  capped === FORECAST_CEILING && capped < 1,
  `${capped}`,
)
