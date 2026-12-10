import { checks } from './harness'
import { CATEGORIES, QUESTS } from '../src/data'
import type { QuestFeedback, UserProfile } from '../src/data'
import { makeRandom, shuffle } from '../src/services/random'
import { questRecommender } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'
import {
  canFill,
  dayShapes,
  questsForDay,
  selectionState,
  worthOf,
  DAY_WORTH,
} from '../src/services/dayQuests'
import type { RankedQuest, RecommenderState } from '../src/services/types'

/**
 * The day that adds up to ten.
 *
 * The number of quests is not authored anywhere: it falls out of what the
 * day's places are worth, which is the point of the feature. So the things
 * worth holding are that the total is always ten, that the shape belongs to
 * the date rather than to whatever the user has turned down, and that a
 * reaction moves one place on the day and leaves the rest where they are.
 */
const { assert } = checks('day')

const profileFor = (answers: Record<string, string | string[]> = {}): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: {
    studies: 'yes', sport: ['gym'], sportFreq: 'some', breakHabits: ['sleep'],
    appetite: 'balanced', budget: 'medium', freeWhen: 'varies',
    livesWith: 'flatmates', hasCar: 'yes', hasPet: 'yes',
    chronotype: 'morning', screen: 'mid', social: 'some', coffee: 'one',
    ...answers,
  },
  createdAt: Date.now(),
})

const rankOn = (state: RecommenderState, profile: UserProfile, today: Date) =>
  questRecommender.rank(state, {
    today,
    predictions: predictionEngine.predictionsFor(today, profile),
    crew: [],
    profile,
  })

/**
 * The day as the app builds it: the morning's ranking, carrying whatever
 * the user has since turned down or finished.
 */
const dayFor = (
  live: RecommenderState,
  profile: UserProfile,
  today: Date,
  morning: RecommenderState = live,
) => questsForDay(rankOn(selectionState(morning, live), profile, today), today)

const ids = (day: RankedQuest[]) => day.map((r) => r.quest.id)
const worths = (day: RankedQuest[]) => day.map((r) => r.quest.worth).sort((a, b) => a - b)

console.log('\n1. the shapes, worked out twice and agreed on')

/** The same enumeration, written again from the rule rather than imported. */
const mine: number[][] = []
for (let five = 0; five <= 2; five += 1)
  for (let four = 0; four <= 2; four += 1)
    for (let three = 0; three <= 3; three += 1)
      for (let two = 0; two <= 5; two += 1) {
        if (5 * five + 4 * four + 3 * three + 2 * two !== DAY_WORTH) continue
        mine.push([
          ...Array(two).fill(2), ...Array(three).fill(3),
          ...Array(four).fill(4), ...Array(five).fill(5),
        ])
      }

const asText = (shapes: number[][]) =>
  shapes.map((s) => [...s].sort((a, b) => a - b).join('+')).sort().join(' | ')

const SHAPES = dayShapes()
assert('the service finds the same seven shapes', asText(SHAPES) === asText(mine), asText(SHAPES))
assert('there are seven of them', SHAPES.length === 7, `${SHAPES.length}`)

for (const shape of SHAPES) {
  assert(`${shape.join('+')} pays ten`, shape.reduce((a, b) => a + b, 0) === DAY_WORTH)
  assert(`${shape.join('+')} is two to five quests`, shape.length >= 2 && shape.length <= 5)
}

console.log('\n2. a year of days, each one worth ten')

const profile = profileFor()
const fresh = questRecommender.initialState(profile)
const sizes = new Set<number>()
const shapesSeen = new Set<string>()

for (let i = 0; i < 365; i += 1) {
  const today = new Date(2026, 0, 1 + i)
  const day = dayFor(fresh, profile, today)
  const label = today.toDateString()

  assert(`${label} pays ten`, worthOf(day) === DAY_WORTH, `${worthOf(day)} from ${worths(day).join('+')}`)
  assert(`${label} is two to five quests`, day.length >= 2 && day.length <= 5, `${day.length}`)
  assert(`${label} repeats nothing`, new Set(ids(day)).size === day.length)
  assert(
    `${label} names no category twice`,
    new Set(day.map((r) => r.quest.category)).size === day.length,
    day.map((r) => `${r.quest.id}:${r.quest.category}`).join(' '),
  )
  sizes.add(day.length)
  shapesSeen.add(worths(day).join('+'))
}

assert('a day can be as short as two quests', sizes.has(2), [...sizes].join(','))
assert('a day can be as long as five', sizes.has(5), [...sizes].join(','))
assert('all seven shapes come round inside a year', shapesSeen.size === 7, [...shapesSeen].join(' '))

console.log('\n3. the same day is the same day')

for (const date of [new Date(2026, 11, 10), new Date(2027, 4, 2), new Date(2026, 1, 28)]) {
  const once = dayFor(fresh, profile, date)
  const twice = dayFor(fresh, profile, date)
  assert(`${date.toDateString()} is stable`, ids(once).join() === ids(twice).join())
}

const run = [0, 1, 2, 3, 4, 5, 6].map((i) => dayFor(fresh, profile, new Date(2026, 11, 7 + i)))
assert(
  'a week is not seven copies of Monday',
  new Set(run.map((d) => ids(d).join())).size >= 5,
  run.map((d) => ids(d).join('+')).join(' | '),
)

console.log('\n4. the shape belongs to the date, the quests to the ranking')

// Two people who want opposite things get the same places to fill and
// different quests in them. A shape that moved with taste would make the
// number of quests a reward, which it is not.
const sleeper = profileFor({ breakHabits: ['sleep'], chronotype: 'night' })
const mover = profileFor({ breakHabits: ['movement'], sport: ['run', 'gym'], sportFreq: 'most' })

for (let i = 0; i < 60; i += 1) {
  const today = new Date(2026, 2, 1 + i)
  const a = dayFor(questRecommender.initialState(sleeper), sleeper, today)
  const b = dayFor(questRecommender.initialState(mover), mover, today)
  assert(
    `${today.toDateString()}: both are asked for the same ten`,
    worths(a).join('+') === worths(b).join('+'),
    `${worths(a).join('+')} vs ${worths(b).join('+')}`,
  )
}

const differ = Array.from({ length: 60 }, (_, i) => {
  const today = new Date(2026, 2, 1 + i)
  const a = ids(dayFor(questRecommender.initialState(sleeper), sleeper, today)).join()
  const b = ids(dayFor(questRecommender.initialState(mover), mover, today)).join()
  return a !== b
}).filter(Boolean).length
assert('and they are not given the same quests', differ >= 45, `${differ} of 60 days differ`)

/**
 * The same shape filled by the ranking alone, with no care for categories.
 * Used only to show what the no-repeats rule costs.
 */
const fillBlind = (ranked: RankedQuest[], shape: number[]): string[] => {
  const left = [...ranked].sort(
    (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
  )
  const out: string[] = []
  for (const part of [...shape].sort((a, b) => b - a)) {
    const index = left.findIndex((r) => r.quest.worth === part)
    if (index === -1) continue
    out.push(left[index].quest.id)
    left.splice(index, 1)
  }
  return out
}

console.log('\n5. turning one down moves that card, and says why if it moves another')

const today = new Date(2026, 11, 10)
const before = dayFor(fresh, profile, today)

let clean = 0
let nudged = 0

for (let i = 0; i < 120; i += 1) {
  const date = new Date(2026, 0, 3 + i * 3)
  const was = dayFor(fresh, profile, date)

  for (const victim of was) {
    const live = questRecommender.applyFeedback(fresh, victim.quest.id, 'less', date.getTime())
    const now = dayFor(live, profile, date, fresh)
    const label = `${date.toDateString()}, turning down ${victim.quest.id}`

    assert(`${label} leaves a day worth ten`, worthOf(now) === DAY_WORTH, `${worthOf(now)}`)
    assert(`${label} takes it off the day`, !ids(now).includes(victim.quest.id))
    assert(
      `${label} asks for the same ten`,
      worths(now).join('+') === worths(was).join('+'),
      `${worths(was).join('+')} -> ${worths(now).join('+')}`,
    )

    const gone = was.filter((r) => r.quest.id !== victim.quest.id && !ids(now).includes(r.quest.id))

    if (gone.length === 0) clean += 1
    else nudged += 1

    assert(
      `${label} moves at most two other cards`,
      gone.length <= 2,
      `${ids(was).join(' ')} -> ${ids(now).join(' ')}`,
    )
    // And when one does move, the no-repeats rule is what moved it: the
    // same day filled blind to categories keeps every other card.
    if (gone.length > 0) {
      const blindBefore = fillBlind(rankOn(selectionState(fresh, fresh), profile, date), worths(was))
      const blindAfter = fillBlind(rankOn(selectionState(fresh, live), profile, date), worths(was))
      const blindGone = blindBefore.filter(
        (id) => id !== victim.quest.id && !blindAfter.includes(id),
      )
      assert(
        `${label} moves ${gone.map((r) => r.quest.id).join(', ')} for the sake of spanning categories`,
        blindGone.length === 0,
        `blind: ${blindBefore.join(' ')} -> ${blindAfter.join(' ')}`,
      )
    }
  }
}

assert(
  'most reactions move nothing but the card they were given to',
  clean > nudged * 2,
  `${clean} clean, ${nudged} with a knock-on`,
)

// A quest the day never had does not touch it at all. The lesson phase 9
// learned about the week's challenge, which the day inherits.
const outsider = QUESTS.find((q) => !ids(before).includes(q.id))
if (outsider) {
  const after = dayFor(
    questRecommender.applyFeedback(fresh, outsider.id, 'less', today.getTime()),
    profile,
    today,
    fresh,
  )
  assert(
    `turning down ${outsider.id}, which was not on it, leaves the day alone`,
    ids(after).join() === ids(before).join(),
    `${ids(before).join(' ')} -> ${ids(after).join(' ')}`,
  )
}

// The same reaction with the morning's ranking thrown away: the day comes
// apart. This is what `selectionState` is for, stated as a property rather
// than as a comment.
let loose = 0
for (const victim of before) {
  const live = questRecommender.applyFeedback(fresh, victim.quest.id, 'less', today.getTime())
  const unheld = questsForDay(rankOn(live, profile, today), today)
  loose += before.filter(
    (r) => r.quest.id !== victim.quest.id && !ids(unheld).includes(r.quest.id),
  ).length
}
assert(
  'holding the morning ranking is what keeps the rest of the day still',
  loose > 0,
  `${loose} cards would have moved on their own`,
)

console.log('\n6. every quest on it is one the ranking offered')

for (let i = 0; i < 120; i += 1) {
  const date = new Date(2026, 5, 1 + i)
  const ranked = rankOn(fresh, profile, date)
  const day = questsForDay(ranked, date)
  const offered = new Set(ranked.map((r) => r.quest.id))
  assert(
    `${date.toDateString()} offers nothing from outside the pool`,
    ids(day).every((id) => offered.has(id)),
  )
}

console.log('\n7. the narrowest person still gets a day')

const PEOPLE: [string, UserProfile][] = [
  ['somebody who is not a student', profileFor({ studies: 'no', studyField: '' })],
  ['somebody with no money', profileFor({ budget: 'none' })],
  ['somebody living alone', profileFor({ livesWith: 'alone', hasCar: 'no', hasPet: 'no' })],
  [
    'the narrowest person the questions allow',
    profileFor({
      studies: 'no', studyField: '', budget: 'none', livesWith: 'alone',
      hasCar: 'no', hasPet: 'no', works: 'yes', workShift: 'evening',
      freeWhen: 'morning', neverDo: ['strangers', 'spend', 'cold', 'early', 'public'],
    }),
  ],
]

for (const [who, person] of PEOPLE) {
  const start = questRecommender.initialState(person)
  for (let i = 0; i < 30; i += 1) {
    const date = new Date(2026, 8, 1 + i)
    const day = dayFor(start, person, date)
    assert(`${who} is given ten on ${date.toDateString()}`, worthOf(day) === DAY_WORTH, `${worthOf(day)}`)
    assert(`${who} is given two to five quests`, day.length >= 2 && day.length <= 5)
  }
}

console.log('\n8. a pool too thin to make ten pays what it can, never more')

// Somebody who has turned down nearly everything. The day is short and
// honest rather than padded out to ten with quests they said no to.
let bitter = fresh
for (const quest of QUESTS.slice(0, 44)) {
  bitter = questRecommender.applyFeedback(bitter, quest.id, 'less', today.getTime())
}
const thin = rankOn(bitter, profile, today)
const short = questsForDay(thin, today)

assert('what is left is still four quests or fewer', thin.length <= 4, `${thin.length}`)
assert('a day drawn from it never pays more than ten', worthOf(short) <= DAY_WORTH, `${worthOf(short)}`)
assert(
  'and it is only made of what is left',
  ids(short).every((id) => thin.some((r) => r.quest.id === id)),
)
assert(
  'a shape is used whenever one fits',
  SHAPES.some((s) => canFill(thin, s)) ? worthOf(short) === DAY_WORTH : true,
)

console.log('\n9. no category is quietly cheaper than another')

// The day spans categories, so if one category were the cheap one the
// spread would be a price list. Checked over a year: what each category
// pays, when it appears, has to come out close to even.
const paid = new Map<string, number[]>()
for (const category of CATEGORIES) paid.set(category, [])
for (let i = 0; i < 365; i += 1) {
  const date = new Date(2026, 0, 1 + i)
  for (const { quest } of dayFor(fresh, profile, date)) {
    paid.get(quest.category)?.push(quest.worth)
  }
}
const means = [...paid.entries()]
  .filter(([, list]) => list.length > 0)
  .map(([category, list]) => [category, list.reduce((a, b) => a + b, 0) / list.length] as const)

for (const [category, mean] of means) {
  assert(`${category} turns up on the day`, (paid.get(category)?.length ?? 0) > 0)
  assert(`${category} pays between two and five on average`, mean >= 2 && mean <= 5, mean.toFixed(2))
}
const spread = Math.max(...means.map(([, m]) => m)) - Math.min(...means.map(([, m]) => m))
assert(
  'no category pays a point more than another, on average',
  spread <= 1,
  means.map(([c, m]) => `${c} ${m.toFixed(2)}`).join(', '),
)

console.log('\n10. the shape falls back in order, never to an unrelated one')

// The same discipline the group challenge learned in phase 9 and the bet
// learned again in phase 11: a seeded order over every shape, and the first
// one that fits. Picked by index into whatever happens to fit, a pool that
// loses one quest can hand the user a different-sized day for no reason
// they could name.
const orderFor = (date: Date) => shuffle(dayShapes(), makeRandom(`day-${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`))

for (let i = 0; i < 40; i += 1) {
  const date = new Date(2026, 3, 1 + i)
  const ranked = rankOn(selectionState(fresh, fresh), profile, date)
  const order = orderFor(date)
  const day = questsForDay(ranked, date)
  const first = order.find((shape) => canFill(ranked, shape))

  assert(
    `${date.toDateString()} takes the first shape that fits`,
    first !== undefined && [...first].sort().join('+') === worths(day).join('+'),
    `${worths(day).join('+')} vs ${first?.join('+')}`,
  )

  // Starve the worth that shape leans on hardest and it should fall to the
  // next shape in the same order, not to whatever else happens to fit.
  const leaned = [...(first ?? [])].sort((a, b) => b - a)[0]
  let starved = fresh
  for (const quest of QUESTS.filter((q) => q.worth === leaned)) {
    starved = questRecommender.applyFeedback(starved, quest.id, 'less', date.getTime())
  }
  const thinner = rankOn(selectionState(fresh, starved), profile, date)
  const next = order.find((shape) => canFill(thinner, shape))
  const after = questsForDay(thinner, date)

  if (next) {
    assert(
      `${date.toDateString()} falls to the next shape in the same order`,
      [...next].sort().join('+') === worths(after).join('+'),
      `${worths(after).join('+')} vs ${next.join('+')}`,
    )
    assert(`${date.toDateString()} still pays ten after the fall`, worthOf(after) === DAY_WORTH)
  } else {
    assert(`${date.toDateString()} pays what it can when nothing fits`, worthOf(after) <= DAY_WORTH)
  }
}

/*
 * A reaction that is not "not this one" never moves the day — including on
 * a quest whose like has come round.
 *
 * This one is here because it was false. `selectionState` read today's
 * reactions and nothing else, so pressing "more like this" on a returning
 * like wrote 'more' over the 'liked' the quest was standing on, the
 * returning-like bonus went with it, and the quest the user had just asked
 * for more of fell off the day. The screen then said so, in those words:
 * "more like this, so it is off today". Over twelve hundred lived days it
 * happened thirty-four times, with 'skipped' and 'done' doing the same.
 *
 * The property holds the rule rather than the symptom: of the five
 * reactions, exactly two may take a quest off the day.
 */
const REMOVES: QuestFeedback[] = ['less', 'liked']
const ALL_FEEDBACK: QuestFeedback[] = ['more', 'less', 'skipped', 'liked', 'done']

for (let i = 0; i < 24; i += 1) {
  const date = new Date(2026, 5, 1 + i)
  const person = profileFor(i % 2 ? { chronotype: 'night' } : {})
  let worn = questRecommender.initialState(person)

  // Wear the state in: a fortnight of likes, so some of them have come
  // round by the time the reactions below are given.
  const seedDay = new Date(2026, 4, 1 + i)
  for (const quest of QUESTS.slice(i % 7, (i % 7) + 9)) {
    worn = questRecommender.applyFeedback(worn, quest.id, 'liked', seedDay.getTime())
  }

  const morning = worn
  const day = questsForDay(rankOn(selectionState(morning, worn), person, date), date)

  for (const row of day) {
    for (const feedback of ALL_FEEDBACK) {
      const after = questsForDay(
        rankOn(
          selectionState(
            morning,
            questRecommender.applyFeedback(worn, row.quest.id, feedback, date.getTime()),
          ),
          person,
          date,
        ),
        date,
      )
      const stillOn = after.some((entry) => entry.quest.id === row.quest.id)
      assert(
        `“${row.quest.title}” + ${feedback} ${REMOVES.includes(feedback) ? 'leaves' : 'holds'} the day`,
        stillOn === !REMOVES.includes(feedback),
        `${date.toDateString()}: ${feedback} left it ${stillOn ? 'on' : 'off'}`,
      )
    }
  }
}
