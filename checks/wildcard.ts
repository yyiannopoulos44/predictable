import { checks } from './harness'
import { QUESTS } from '../src/data'
import type { UserProfile, WildCardToken } from '../src/data'
import { dayStamp, weekStart, wildCardFor } from '../src/services'
import { isPossibleFor } from '../src/services/recommenderService'
import { dayOffRefusalFor, daysOff, earnedIn, isDayOff, unspent } from '../src/services'
import { pruneHiddenAnswers } from '../src/services/profileBuilder'

/**
 * The week's challenge and the day off it buys. This is the only thing in
 * the app that can be earned and then spent, so the rules around it are the
 * ones most worth holding: one a week, hard but possible, and a token that
 * cannot be spent twice.
 */
const { assert } = checks('wildcard')

const HARD = 3

console.log('\n1. weeks start on Monday, Sunday included')

for (const [date, monday] of [
  [new Date(2026, 11, 7), '2026-12-07'], // a Monday
  [new Date(2026, 11, 8), '2026-12-07'],
  [new Date(2026, 11, 12), '2026-12-07'],
  [new Date(2026, 11, 13), '2026-12-07'], // the Sunday belongs to it
  [new Date(2026, 11, 14), '2026-12-14'],
] as [Date, string][]) {
  assert(
    `${date.toDateString()} belongs to the week of ${monday}`,
    dayStamp(weekStart(date)) === monday,
    dayStamp(weekStart(date)),
  )
  assert(`${date.toDateString()}: that day is a Monday`, weekStart(date).getDay() === 1)
}

console.log('\n2. one a week, hard, and the same all week')

const weeks = new Map<string, string>()
const weekdays = new Set<string>()
const quests = new Set<string>()

for (let i = 0; i < 52 * 7; i++) {
  const today = new Date(2026, 11, 7 + i)
  const card = wildCardFor(today, null)
  if (!card) {
    assert(`${dayStamp(today)}: a card was offered at all`, false)
    continue
  }

  assert(`${dayStamp(today)}: the challenge is the hardest tier`,
    card.quest.disruption === HARD, `${card.quest.disruption}`)
  assert(`${dayStamp(today)}: it lands inside its own week`,
    card.day >= card.week && card.day <= card.until)
  assert(`${dayStamp(today)}: the week runs Monday to Sunday`,
    dayStamp(weekStart(new Date(2026, 11, 7 + i))) === card.week)
  assert(`${dayStamp(today)}: it is live only once it has landed`,
    card.state === (dayStamp(today) >= card.day ? 'live' : 'upcoming'))

  // The same card all week is the point of seeding it by the week: a
  // challenge that changed under the user on Wednesday would be two.
  const seen = weeks.get(card.week)
  if (seen === undefined) weeks.set(card.week, `${card.day}|${card.quest.id}`)
  else
    assert(`${card.week}: the same card all week long`,
      seen === `${card.day}|${card.quest.id}`, `${seen} then ${card.day}|${card.quest.id}`)

  weekdays.add(card.weekday)
  quests.add(card.quest.id)
}

console.log('\n3. the data can produce every day and more than one challenge')

assert('every weekday is used over a year', weekdays.size === 7,
  [...weekdays].join(', '))
assert('and more than a handful of challenges', quests.size >= 8, `${quests.size}`)
assert(
  'the pool it draws from is the hard tier',
  [...quests].every((id) => QUESTS.find((q) => q.id === id)?.disruption === HARD),
)
assert(
  'there are hard quests it has not used, so it is choosing',
  quests.size <= QUESTS.filter((q) => q.disruption === HARD).length,
)

console.log('\n4. never something this profile cannot do')

const profile = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: pruneHiddenAnswers({
    chronotype: 'morning', wake: 'early', studies: 'no', works: 'no',
    sport: ['none'], commute: 'walk', social: 'none', screen: 'mid',
    coffee: 'none', budget: 'none', freeWhen: 'varies', livesWith: 'family',
    hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
    ...answers,
  }),
  createdAt: new Date(2026, 0, 5).getTime(),
})

for (const who of [
  profile({}),
  profile({ budget: 'none', hasCar: 'no', livesWith: 'family' }),
  profile({ works: 'yes', workShift: 'evening' }),
  profile({ studies: 'yes', studyField: 'Law' }),
]) {
  for (let i = 0; i < 30; i++) {
    const card = wildCardFor(new Date(2026, 11, 7 + i * 7), who)
    assert(`week ${i}: a card exists for this profile`, card !== null)
    if (!card) continue
    assert(
      `week ${i}: "${card.quest.id}" is something they can actually do`,
      isPossibleFor(card.quest, who),
    )
  }
}

console.log('\n5. the first one waits on the day they joined')

const joinDay = new Date(2026, 11, 10)
const newcomer: UserProfile = { ...profile({}), createdAt: joinDay.getTime() }
const firstCard = wildCardFor(joinDay, newcomer)!
assert('the first card lands on the join day', firstCard.day === dayStamp(joinDay),
  firstCard.day)
assert('and is live right away', firstCard.state === 'live')
assert('and says it is the first', firstCard.first === true)

const laterWeek = wildCardFor(new Date(2026, 11, 17), newcomer)!
assert('the week after is back on the seeded day', laterWeek.first === false)
assert('and it is a different week', laterWeek.week !== firstCard.week)

console.log('\n6. a token is earned once and spent once')

const token = (week: string, spentOn?: string): WildCardToken => ({
  week,
  questId: 'dark-evening',
  title: 'An evening with nothing on',
  earnedAt: 1,
  ...(spentOn ? { spentOn } : {}),
})

const ledger = [token('2026-12-07', '2026-12-09'), token('2026-12-14')]
assert('a week with a token finds it', earnedIn(ledger, '2026-12-07') !== undefined)
assert('a week without one does not', earnedIn(ledger, '2026-11-30') === undefined)
assert('only the unspent one is in hand', unspent(ledger).length === 1)
assert('and it is the newer one', unspent(ledger)[0].week === '2026-12-14')
assert('the spent day is the day off', daysOff(ledger).join() === '2026-12-09')
assert('that day reads as a day off', isDayOff(ledger, new Date(2026, 11, 9)))
assert('and the day beside it does not', !isDayOff(ledger, new Date(2026, 11, 10)))
assert('an empty ledger buys no days off', daysOff([]).length === 0)
assert('and holds nothing', unspent([]).length === 0)

console.log(`${weeks.size} weeks, ${weekdays.size} weekdays, ${quests.size} different challenges`)

/*
 * What a day off has left to buy.
 *
 * A day off is a day the app does not ask for anything, and a filed day has
 * already been asked and answered: its quests are in the record, its points
 * are counted, the streak has its day. Spending the week's one token there
 * bought nothing, still cost a week, and — because a day off empties the day
 * it lands on — took the points earned before filing off the record with the
 * quests they came from. The offer is refused in words now, the way a bet's
 * and a photograph's are.
 */
const CASES: { held: number; off: boolean; filed: boolean; want: string | null }[] = []
for (const held of [0, 1, 2, 5])
  for (const off of [false, true])
    for (const filed of [false, true])
      CASES.push({
        held,
        off,
        filed,
        want: off ? 'taken' : filed ? 'filed' : held < 1 ? 'none-held' : null,
      })

for (const { held, off, filed, want } of CASES) {
  const got = dayOffRefusalFor(held, off, filed)
  assert(
    `${held} in hand, ${off ? 'already off' : 'on'}, ${filed ? 'saved' : 'unsaved'}: ${want ?? 'it can be taken'}`,
    got === want,
    `${got}`,
  )
}

assert(
  'a day already off is refused whatever else is true',
  CASES.filter((c) => c.off).every((c) => dayOffRefusalFor(c.held, true, c.filed) === 'taken'),
)
assert(
  'a saved day is refused however many are in hand',
  [0, 1, 2, 5].every((held) => dayOffRefusalFor(held, false, true) === 'filed'),
)
assert(
  'and it can only be taken with one in hand, on a day that is neither',
  dayOffRefusalFor(1, false, false) === null &&
    dayOffRefusalFor(0, false, false) === 'none-held',
)
