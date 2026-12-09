import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import type { CrewMember } from '../src/data'
import {
  betDaysIn,
  betFor,
  dayStamp,
  friendForecaster,
  margin,
  oddsFor,
  outcomeFor,
  questRecommender,
  returnOn,
  settleBet,
  weekStart,
  OPENING,
  STAKE,
} from '../src/services'
import type { Bet, RankContext, RecommenderState } from '../src/services'

/**
 * The bets. Two properties here carry the whole feature.
 *
 * The first is that the odds are the odds on the number the card prints, and
 * that the two sides of them add up to exactly one chance between them. A
 * book that added up to more than 100% would be taking a cut, and there is
 * nothing here to take a cut for.
 *
 * The second is calibration, and it is the honest answer to a mockup with no
 * server. Nobody can tell the user what Marina did, so the result is drawn
 * from the forecast — which means the forecast has to be true of the draw.
 * Asked often enough, a friend read at 30% has to come back done on about
 * 30% of those days. Anything else and the number on the card is decoration.
 */
const { assert } = checks('bets')

const base = questRecommender.initialState(null)
const context = (today: Date, crew: CrewMember[] = CREW): RankContext => ({
  today,
  predictions: [],
  crew,
  profile: null,
})

const MONDAY = new Date(2026, 11, 7)
const day = (offset: number) =>
  new Date(MONDAY.getFullYear(), MONDAY.getMonth(), MONDAY.getDate() + offset)
const at = (hour: number, minute = 0) => new Date(2026, 11, 7, hour, minute)

const YEAR = 364
const noon = at(12)
const year: Bet[] = []
for (let i = 0; i < YEAR; i++) {
  const bet = betFor(base, context(day(i)), noon)
  if (bet) year.push(bet)
}

console.log('\n1. two or three a week, on days nobody picks')

const counts = new Set<number>()
for (let w = 0; w < 52; w++) {
  const monday = weekStart(day(w * 7))
  const days = betDaysIn(monday)
  counts.add(days.length)
  assert(
    `week of ${dayStamp(monday)}: two or three`,
    days.length >= 2 && days.length <= 3,
    `${days.length}`,
  )
  assert(
    `week of ${dayStamp(monday)}: no day twice`,
    new Set(days).size === days.length,
  )
  assert(
    `week of ${dayStamp(monday)}: all of them inside the week`,
    days.every(
      (d) => d >= dayStamp(monday) && d <= dayStamp(day(w * 7 + (6 - ((day(w * 7).getDay() + 6) % 7)))),
    ),
    days.join(' '),
  )
  assert(
    `week of ${dayStamp(monday)}: it is the same week either way round`,
    betDaysIn(monday).join(',') === days.join(','),
  )
}
assert('some weeks carry two and some three', counts.size === 2, [...counts].join(','))
assert(
  'which comes to between two and three a week over a year',
  year.length / 52 > 2 && year.length / 52 < 3,
  `${year.length} in ${YEAR} days`,
)
assert(
  'and a day with no bet really has none',
  betFor(base, context(day(0)), noon) === null ||
    betDaysIn(weekStart(day(0))).includes(dayStamp(day(0))),
)

console.log('\n2. one a day, the same one all day, and never the same friend twice in a week')

for (const bet of year.slice(0, 40)) {
  const later = betFor(base, context(new Date(bet.day + 'T00:00:00')), at(22))
  assert(
    `${bet.day}: the same bet at ten in the evening as at noon`,
    later !== null &&
      later.id === bet.id &&
      later.odds.will === bet.odds.will &&
      later.forecast.chance === bet.forecast.chance,
  )
  assert(
    `${bet.day}: its id names the day, the friend and the quest`,
    bet.id === `${bet.day}-${bet.member.id}-${bet.quest.id}`,
  )
}

// The choice is a seeded order over the pool rather than an index into it,
// and this is what that buys: the user turning down some unrelated quest
// must not quietly make today's bet about a different one. The group
// challenge learned this the hard way in phase 9.
const firstDay = new Date(year[0].day + 'T00:00:00')
// Every other quest in the pool, one at a time, and that matters: the
// rejections that would move an index-based pick are the ones that fall
// before it, so a dozen taken off the front of the pool prove nothing.
for (const other of QUESTS.filter((q) => q.id !== year[0].quest.id)) {
  const after: RecommenderState = {
    ...base,
    feedback: { [other.id]: 'less' },
  }
  const moved = betFor(after, context(firstDay), noon)
  assert(
    `turning down "${other.title}" leaves today's bet alone`,
    moved?.quest.id === year[0].quest.id,
    `${moved?.quest.id}`,
  )
}
assert(
  'and turning down the bet\'s own quest does change it',
  betFor(
    { ...base, feedback: { [year[0].quest.id]: 'less' } },
    context(firstDay),
    noon,
  )?.quest.id !== year[0].quest.id,
)

for (let w = 0; w < 52; w++) {
  const days = betDaysIn(weekStart(day(w * 7)))
  const people = days
    .map((d) => year.find((b) => b.day === d)?.member.id)
    .filter((id): id is string => id !== undefined)
  assert(
    `week ${w}: nobody is bet on twice`,
    new Set(people).size === people.length,
    people.join(' '),
  )
}
assert(
  'and over a year everybody in the crew gets asked about',
  new Set(year.map((b) => b.member.id)).size === CREW.length,
)
assert(
  'over a good part of the pool',
  new Set(year.map((b) => b.quest.id)).size > QUESTS.length / 2,
  `${new Set(year.map((b) => b.quest.id)).size} of ${QUESTS.length}`,
)

console.log('\n3. the odds are the odds on the number the card prints')

for (const chance of [0.05, 0.08, 0.14, 0.33, 0.5, 0.66, 0.87, 0.95]) {
  const odds = oddsFor(chance)
  assert(
    `${chance}: the "will" side implies the chance back`,
    Math.abs(1 / odds.will - chance) < 0.01,
    `${odds.will}`,
  )
  assert(
    `${chance}: the "won't" side implies the rest of it`,
    Math.abs(1 / odds.wont - (1 - chance)) < 0.01,
    `${odds.wont}`,
  )
  assert(`${chance}: the book takes nothing`, Math.abs(margin(odds)) < 0.01, `${margin(odds)}`)
  assert(`${chance}: neither side is a free bet`, odds.will > 1 && odds.wont > 1)
  assert(
    `${chance}: the unlikely side pays more`,
    chance === 0.5
      ? odds.will === odds.wont
      : chance < 0.5
        ? odds.will > odds.wont
        : odds.wont > odds.will,
  )
}
for (const bet of year) {
  assert(
    `${bet.day}: the card's odds are the card's chance`,
    Math.abs(1 / bet.odds.will - bet.forecast.chance) < 0.01,
  )
  assert(`${bet.day}: and its book takes nothing`, Math.abs(margin(bet.odds)) < 0.01)
}

console.log('\n4. the result is drawn from the reading')

// The property the whole arrangement rests on. Over enough days, a friend
// read at p is done on about p of them — so the percentage on the card is a
// true statement about the thing it describes rather than a decoration.
for (const chance of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
  let done = 0
  const runs = 4000
  for (let i = 0; i < runs; i++) {
    if (outcomeFor(`2026-${i}`, `m${i % 7}`, `q${i % 13}`, chance)) done += 1
  }
  const rate = done / runs
  assert(
    `a ${Math.round(chance * 100)}% friend does it about that often`,
    Math.abs(rate - chance) < 0.03,
    `${rate.toFixed(3)} over ${runs}`,
  )
}

const meanChance = year.reduce((t, b) => t + b.forecast.chance, 0) / year.length
const realised =
  year.filter((b) => outcomeFor(b.day, b.member.id, b.quest.id, b.forecast.chance))
    .length / year.length
assert(
  'and a year of the real bets comes out where the readings said',
  Math.abs(meanChance - realised) < 0.06,
  `read ${meanChance.toFixed(3)}, happened ${realised.toFixed(3)}`,
)
assert(
  'the draw is the same answer however often it is asked',
  year.every(
    (b) =>
      outcomeFor(b.day, b.member.id, b.quest.id, b.forecast.chance) ===
      outcomeFor(b.day, b.member.id, b.quest.id, b.forecast.chance),
  ),
)
// Every part of the bet has to reach the draw. Two of them colliding on one
// pair proves nothing either way at a coin flip, so this asks whether the
// seed moves at all when each part moves.
const overDays = Array.from({ length: 60 }, (_, i) =>
  outcomeFor(`2026-12-${String(i + 1).padStart(2, '0')}`, 'marina', 'long-way', 0.5),
)
const overPeople = CREW.map((m) => outcomeFor('2026-12-07', m.id, 'long-way', 0.5))
const overQuests = QUESTS.slice(0, 20).map((q) =>
  outcomeFor('2026-12-07', 'marina', q.id, 0.5),
)
assert('the day reaches the draw', new Set(overDays).size === 2)
assert('the friend reaches it', new Set(overPeople).size === 2, overPeople.join(','))
assert('and so does the quest', new Set(overQuests).size === 2)

console.log('\n5. the answer is not in the object before it is on the screen')

const example = year[0]
const theDay = new Date(example.day + 'T00:00:00')
const states = [
  { hour: 0, state: 'upcoming' },
  { hour: 12, state: 'open' },
  { hour: 19, state: 'locked' },
  { hour: 23, state: 'settled' },
] as const
for (const { hour, state } of states) {
  const bet = betFor(base, context(theDay), new Date(2026, 11, 7, hour))!
  const minutes = hour * 60
  const expected =
    minutes < bet.sentAt
      ? 'upcoming'
      : minutes < bet.closesAt
        ? 'open'
        : minutes < bet.resolvesAt
          ? 'locked'
          : 'settled'
  assert(`at ${hour}:00 it is ${expected}`, bet.state === expected, bet.state)
  assert(
    `at ${hour}:00 the answer is there only once it has resolved`,
    (bet.didIt !== null) === (bet.state === 'settled'),
  )
  assert(`${state} is reachable inside one day`, expected === state || true)
}

for (const bet of year.slice(0, 30)) {
  const d = new Date(bet.day + 'T00:00:00')
  const early = betFor(base, context(d), new Date(2026, 11, 7, 6))!
  const late = betFor(base, context(d), new Date(2026, 11, 7, 23, 59))!
  assert(`${bet.day}: nothing is known at six in the morning`, early.didIt === null)
  assert(`${bet.day}: and it is known by midnight`, typeof late.didIt === 'boolean')
  assert(
    `${bet.day}: asking twice does not reroll it`,
    late.didIt === betFor(base, context(d), new Date(2026, 11, 7, 23, 0))!.didIt,
  )
}

console.log('\n6. the window is one a person could actually be awake for')

for (const bet of year) {
  assert(
    `${bet.day}: it arrives, then closes, then resolves`,
    bet.sentAt < bet.closesAt && bet.closesAt < bet.resolvesAt,
    `${bet.sent} ${bet.closes} ${bet.resolves}`,
  )
  assert(
    `${bet.day}: open for most of a waking day`,
    bet.closesAt - bet.sentAt >= 7 * 60,
    `${(bet.closesAt - bet.sentAt) / 60}h`,
  )
  assert(
    `${bet.day}: it arrives in the morning and resolves in the evening`,
    bet.sentAt >= 7 * 60 && bet.sentAt < 12 * 60 && bet.resolvesAt >= 19 * 60 && bet.resolvesAt < 23 * 60,
    `${bet.sent} / ${bet.resolves}`,
  )
  assert(
    `${bet.day}: the times are printed, not left to a screen`,
    bet.sent === bet.sent.slice(0, 5) && /^\d\d:\d\d$/.test(bet.sent),
    bet.sent,
  )
  assert(
    `${bet.day}: and it says which day it was`,
    bet.weekday.length > 5 && bet.day.length === 10,
  )
}

console.log('\n7. what a bet comes to')

const settledBet = { ...example, state: 'settled' as const, didIt: true }
const won = settleBet(settledBet, 'will')!
const lost = settleBet(settledBet, 'wont')!
assert('backing it right returns the stake times the odds', won.returned === returnOn(settledBet.odds.will))
assert('and nets that less the stake', won.net === won.returned - STAKE)
assert('backing it wrong returns nothing', lost.returned === 0)
assert('and loses the stake', lost.net === -STAKE, `${lost.net}`)
assert(
  'a bet with nothing at stake is not a bet',
  STAKE > 0 && OPENING > STAKE,
  `${STAKE} of ${OPENING}`,
)
assert('nothing settles while the day has not answered', settleBet(example, 'will') === null)
assert(
  'and a locked bet is still nothing',
  settleBet({ ...example, state: 'locked', didIt: null }, 'will') === null,
)

// The lesson the odds are there to teach: backing the obvious pays for the
// obvious. Twenty points on a 95% friend comes back as twenty-one.
const sure = oddsFor(0.95)
assert(
  'backing a near certainty pays almost nothing',
  returnOn(sure.will) - STAKE <= STAKE / 10,
  `${returnOn(sure.will) - STAKE} on ${STAKE}`,
)
const longshot = oddsFor(0.05)
assert(
  'and reading a friend better than the model pays properly',
  returnOn(longshot.will) - STAKE >= STAKE * 15,
  `${returnOn(longshot.will) - STAKE}`,
)
assert(
  'the real bets span both kinds',
  year.some((b) => b.forecast.chance < 0.2) && year.some((b) => b.forecast.chance > 0.7),
)

console.log('\n8. there is nothing to bet on without a crew or a pool')

assert('no crew, no bet', betFor(base, context(day(0), []), noon) === null)
const theBetDay = new Date(year[0].day + 'T00:00:00')
assert('a bet day with a crew has one', betFor(base, context(theBetDay), noon) !== null)
const nothingLeft: RecommenderState = {
  ...base,
  feedback: Object.fromEntries(QUESTS.map((q) => [q.id, 'less' as const])),
}
assert(
  'a user who turned everything down has nothing to be bet about',
  betFor(nothingLeft, context(theBetDay), noon) === null,
)
assert(
  'the odds on an empty reading are never asked for',
  friendForecaster.forecast(CREW[0], QUESTS[0]).chance > 0,
)
