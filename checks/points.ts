import { checks } from './harness'
import { QUESTS } from '../src/data'
import type { DailyReport, UserProfile } from '../src/data'
import { questRecommender } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'
import { questsForDay, selectionState, worthOf, DAY_WORTH } from '../src/services/dayQuests'
import { pointsIn, pointsSoFar, weekPointsFrom, worthIn } from '../src/services/points'
import { collectReport, dayStamp } from '../src/services/reportService'
import type { RankedQuest, RecommenderState } from '../src/services/types'

/**
 * The points.
 *
 * Ten a day, from the day's quests and from nothing else. Two things make
 * that number worth anything: that it cannot be made to go past ten, and
 * that the number on screen while the day is being lived is the number the
 * filed day keeps. Everything else here is arithmetic over those two.
 */
const { assert } = checks('points')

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

const profile = profileFor()
const morning = questRecommender.initialState(profile)

const dayFor = (live: RecommenderState, today: Date): RankedQuest[] =>
  questsForDay(
    questRecommender.rank(selectionState(morning, live), {
      today,
      predictions: predictionEngine.predictionsFor(today, profile),
      crew: [],
      profile,
    }),
    today,
  )

const ids = (day: RankedQuest[]) => day.map((r) => r.quest.id).join(' ')

console.log('\n1. finishing one pays what it says, and no more')

for (let i = 0; i < 120; i += 1) {
  const today = new Date(2026, 0, 2 + i * 3)
  const day = dayFor(morning, today)
  const label = today.toDateString()

  assert(`${label} is worth ten before anything is done`, worthOf(day) === DAY_WORTH)
  assert(`${label} has paid nothing yet`, pointsSoFar(day, []) === 0)

  let live = morning
  let paid = 0
  for (const entry of day) {
    live = questRecommender.applyFeedback(live, entry.quest.id, 'done', today.getTime())
    paid += entry.quest.worth
    const after = dayFor(live, today)
    const done = Object.entries(live.doneAt).map(([id]) => id)

    // The one that matters: a finished quest stays on its own day. It
    // leaves the pool for a week, so without holding this the day would
    // refill the place and ask for ten all over again.
    assert(
      `${label}: finishing ${entry.quest.id} leaves the day as it was`,
      ids(after) === ids(day),
      `${ids(day)} -> ${ids(after)}`,
    )
    assert(
      `${label}: and the day has paid ${paid}`,
      pointsSoFar(after, done) === paid,
      `${pointsSoFar(after, done)}`,
    )
    assert(`${label}: which is never more than ten`, pointsSoFar(after, done) <= DAY_WORTH)
  }

  assert(`${label} pays exactly ten for the whole day`, paid === DAY_WORTH, `${paid}`)
}

console.log('\n2. a quest that was not on the day pays nothing')

const today = new Date(2026, 11, 10)
const day = dayFor(morning, today)
const outsider = QUESTS.find((q) => !day.some((r) => r.quest.id === q.id))!
assert(
  `finishing ${outsider.id}, which today never asked for, pays nothing`,
  pointsSoFar(day, [outsider.id]) === 0,
)
assert(
  'and the day is still only worth what it was',
  pointsSoFar(day, [...day.map((r) => r.quest.id), outsider.id]) === DAY_WORTH,
)

console.log('\n3. the number on screen is the number that gets filed')

const score = predictionEngine.score(
  predictionEngine.predictionsFor(today, profile),
  Object.fromEntries(
    predictionEngine.predictionsFor(today, profile).map((p, i) => [p.id, i === 0 ? 'defied' : 'hit']),
  ),
)!

for (const howMany of [0, 1, 2, day.length]) {
  const finished = day.slice(0, howMany)
  let live = morning
  for (const entry of finished) {
    live = questRecommender.applyFeedback(live, entry.quest.id, 'done', today.getTime())
  }
  const onScreen = pointsSoFar(dayFor(live, today), finished.map((r) => r.quest.id))

  const report = collectReport({
    today,
    score,
    predictions: predictionEngine.predictionsFor(today, profile),
    proof: {},
    followUps: {},
    dayQuests: dayFor(live, today),
    doneToday: finished.map((r) => r.quest),
    questFeedback: live.feedback,
    sharedQuests: {},
  })

  assert(
    `${howMany} finished: the filed day agrees with the screen`,
    report.points === onScreen,
    `${report.points} vs ${onScreen}`,
  )
  assert(`${howMany} finished: and it was filed out of ten`, report.outOf === DAY_WORTH, `${report.outOf}`)
  assert(`${howMany} finished: reading it back gives the same`, pointsIn(report) === onScreen)
  assert(`${howMany} finished: and so does what it was worth`, worthIn(report) === DAY_WORTH)
}

console.log('\n4. predictability is not money')

// The user's rule, stated the only way it can be: two sets of days that
// did the same quests and read wildly differently have to pay the same.
const filedWith = (predictability: number, done: number[]): DailyReport[] =>
  done.map((worth, i) => ({
    day: dayStamp(new Date(2026, 11, 7 + i)),
    filedAt: 0,
    predictability,
    points: worth,
    outOf: DAY_WORTH,
    defied: 0,
    total: 3,
    predictions: [],
    quests: [
      { id: `q${i}`, title: 'done', category: 'food', worth, ofTheDay: true, reaction: 'done' as const, shared: false },
      { id: `r${i}`, title: 'not done', category: 'sleep', worth: DAY_WORTH - worth, ofTheDay: true, shared: false },
    ],
    categories: [],
  }))

const sunday = new Date(2026, 11, 13, 20)
for (const done of [[2, 5, 10], [0, 0, 0], [10, 10, 10]]) {
  const dull = weekPointsFrom(filedWith(96, done), sunday)
  const wild = weekPointsFrom(filedWith(11, done), sunday)
  assert(
    `the same quests pay the same whether the model read them at 96 or 11 (${done.join('/')})`,
    dull.got === wild.got,
    `${dull.got} vs ${wild.got}`,
  )
  assert(`and they add up to what was done (${done.join('/')})`, dull.got === done.reduce((a, b) => a + b, 0))
}

console.log('\n5. the week is Monday to today, and nothing else')

const monday = new Date(2026, 11, 7)
const lastWeek: DailyReport[] = [
  {
    day: dayStamp(new Date(2026, 11, 6)),
    filedAt: 0, predictability: 50, points: 10, outOf: DAY_WORTH,
    defied: 0, total: 3, predictions: [],
    quests: [{ id: 'q', title: 'q', category: 'food', worth: 10, ofTheDay: true, reaction: 'done' as const, shared: false }],
    categories: [],
  },
]

const fresh = weekPointsFrom(lastWeek, monday)
assert('Sunday belongs to the week before, so Monday starts at nothing', fresh.got === 0, `${fresh.got}`)
assert('and Monday is the only day in it', fresh.days.length === 1, `${fresh.days.length}`)
assert('the week knows where it starts', fresh.from === dayStamp(monday), fresh.from)

const thursday = new Date(2026, 11, 10, 9)
const sofar = weekPointsFrom([...lastWeek, ...filedWith(50, [4, 6])], thursday, { got: 3, of: DAY_WORTH })
assert('Monday to Thursday is four days', sofar.days.length === 4, `${sofar.days.length}`)
assert('what was filed and what is live add up', sofar.got === 4 + 6 + 3, `${sofar.got}`)
assert(
  'and the four days asked for forty, today included because it is live',
  sofar.of === 4 * DAY_WORTH,
  `${sofar.of} from ${sofar.days.map((d) => `${d.got}/${d.of}`).join(' ')}`,
)
assert('today is marked as still being lived', sofar.days[3]?.live === true)

console.log('\n6. a day nobody filed asked for ten and paid nothing')

const skipped = weekPointsFrom(filedWith(50, [8]), thursday)
assert('the week carries every day up to today', skipped.days.length === 4)
assert('the filed one pays', skipped.days[0]?.got === 8)
assert('the missed ones pay nothing', skipped.days[1]?.got === 0 && skipped.days[2]?.got === 0)
assert(
  'and still asked for ten, so the week is not flattered by staying away',
  skipped.days[1]?.of === DAY_WORTH && skipped.days[2]?.of === DAY_WORTH,
  `${skipped.days.map((d) => `${d.got}/${d.of}`).join(' ')}`,
)
assert(
  'today, unfiled and unlived, asks for nothing yet',
  skipped.days[3]?.of === 0,
  `${skipped.days[3]?.of}`,
)

console.log('\n7. the week never pays more than the days it holds')

for (let i = 0; i < 60; i += 1) {
  const now = new Date(2026, 6, 1 + i, 18)
  const week = weekPointsFrom(filedWith(50, [10, 10, 10, 10, 10, 10, 10]), now, { got: DAY_WORTH, of: DAY_WORTH })
  assert(
    `${now.toDateString()}: the week is capped at ten a day`,
    week.got <= week.days.length * DAY_WORTH,
    `${week.got} over ${week.days.length} days`,
  )
  assert(`${now.toDateString()}: and every day of it is capped too`, week.days.every((d) => d.got <= DAY_WORTH))
  assert(
    `${now.toDateString()}: the total is the days added up`,
    week.got === week.days.reduce((sum, d) => sum + d.got, 0),
  )
}
