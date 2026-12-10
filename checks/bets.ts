import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import type { CrewMember } from '../src/data'
import {
  betDaysIn,
  betFor,
  betWeekFrom,
  crewDayQuests,
  hasResolved,
  isUnsure,
  placedFrom,
  refusalFor,
  resolvesAtOn,
  dayStamp,
  friendForecaster,
  outcomeFor,
  questRecommender,
  resultOf,
  weekStart,
  UNSURE_FROM,
  UNSURE_TO,
} from '../src/services'
import type {
  Bet,
  PlacedBet,
  RankContext,
  RecommenderState,
} from '../src/services'

/**
 * The bets. Three properties carry the whole feature.
 *
 * The first is what it is played for, since phase 12: the quest's own worth,
 * the same number that quest pays the friend it is about. So the quest has
 * to be one of *their* day — a quest that was never put to Marina pays her
 * nothing whatever she does, and the sentence on the card would be false.
 *
 * The second is that it is only ever asked where the model is unsure. The
 * payout is symmetric now, so at any other reading agreeing with the app
 * would be free points, and this app would be paying people to trust it.
 *
 * The third is calibration, and it is the honest answer to a mockup with no
 * server. Nobody can tell the user what Marina did, so the result is drawn
 * from the forecast — which means the forecast has to be true of the draw.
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
    `week of ${dayStamp(monday)}: it is the same week either way round`,
    betDaysIn(monday).join(',') === days.join(','),
  )
}
assert('some weeks carry two and some three', counts.size === 2, [...counts].join(','))
assert(
  'a bet only ever lands on one of those days',
  year.every((bet) => betDaysIn(weekStart(new Date(bet.day + 'T00:00:00'))).includes(bet.day)),
)
assert(
  'and most of those days do carry one',
  year.length > YEAR / 7 * 1.5,
  `${year.length} bets in ${YEAR} days`,
)

console.log('\n2. nothing the user does can move the bet')

for (const bet of year.slice(0, 40)) {
  const later = betFor(base, context(new Date(bet.day + 'T00:00:00')), at(22))
  assert(
    `${bet.day}: the same bet at ten in the evening as at noon`,
    later !== null && later.id === bet.id && later.forecast.chance === bet.forecast.chance,
  )
  assert(
    `${bet.day}: its id names the day, the friend and the quest`,
    bet.id === `${bet.day}-${bet.member.id}-${bet.quest.id}`,
  )
}

// The quest used to come off the user's own list, which is what made this
// worth checking one rejection at a time. It comes off the friend's day
// now, so the user cannot reach it at all — including the quest the bet is
// about, which is not theirs to turn down.
const firstDay = new Date(year[0].day + 'T00:00:00')
for (const other of QUESTS) {
  const after: RecommenderState = { ...base, feedback: { [other.id]: 'less' } }
  assert(
    `turning down "${other.title}" leaves today's bet alone`,
    betFor(after, context(firstDay), noon)?.id === year[0].id,
  )
}
const nothingLeft: RecommenderState = {
  ...base,
  feedback: Object.fromEntries(QUESTS.map((q) => [q.id, 'less' as const])),
}
assert(
  'a user who turned down the whole app still has a friend to read',
  betFor(nothingLeft, context(firstDay), noon)?.id === year[0].id,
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

// The crew arrive in whatever order the caller holds them in: the Crew
// screen keeps them alphabetical and the data file does not. Which friend a
// bet is about must not depend on that.
const shuffledCrew = [...CREW].reverse()
const alphabetical = [...CREW].sort((a, b) => a.name.localeCompare(b.name))
for (const bet of year.slice(0, 30)) {
  const d = new Date(bet.day + 'T00:00:00')
  assert(
    `${bet.day}: the same bet whatever order the crew came in`,
    betFor(base, context(d, shuffledCrew), noon)?.id === bet.id &&
      betFor(base, context(d, alphabetical), noon)?.id === bet.id,
  )
}

console.log('\n3. it is their quest, for what it pays them')

for (const bet of year) {
  const theirs = crewDayQuests(bet.member, bet.day)
  assert(
    `${bet.day}: ${bet.quest.title} is on ${bet.member.name}'s own day`,
    theirs.some((quest) => quest.id === bet.quest.id),
    theirs.map((q) => q.id).join(','),
  )
  assert(
    `${bet.day}: and the bet is for what it pays them`,
    bet.worth === theirs.find((quest) => quest.id === bet.quest.id)?.worth,
    `${bet.worth}`,
  )
  assert(`${bet.day}: which is between two and five`, bet.worth >= 2 && bet.worth <= 5)
}

console.log('\n4. only where the model is unsure')

// The rule the symmetric payout forces. Outside the band one side is simply
// the better bet, and a card offering it would be handing out points for
// agreeing with the app.
for (const bet of year) {
  assert(
    `${bet.day}: ${Math.round(bet.forecast.chance * 100)}% is a question worth asking`,
    isUnsure(bet.forecast.chance),
    `${bet.forecast.chance}`,
  )
}
assert('the band is around the middle', UNSURE_FROM < 0.5 && UNSURE_TO > 0.5)
assert('and it is narrow enough to mean something', UNSURE_TO - UNSURE_FROM <= 0.4)
assert(
  'the readings inside it are not all one number',
  new Set(year.map((b) => Math.round(b.forecast.chance * 100))).size > 10,
  `${new Set(year.map((b) => Math.round(b.forecast.chance * 100))).size}`,
)

// A bet day where the model is sure about everything on that friend's day
// has no bet, and the sample data has to be able to produce that — or the
// rule is a comment rather than a rule.
let silent = 0
let asked = 0
for (let i = 0; i < YEAR; i++) {
  const d = day(i)
  if (!betDaysIn(weekStart(d)).includes(dayStamp(d))) continue
  asked += 1
  if (betFor(base, context(d), noon) === null) silent += 1
}
assert(
  'some bet days find nothing the model is unsure about',
  silent > 0,
  `${silent} of ${asked}`,
)
assert(
  'and most of them find something',
  silent < asked / 2,
  `${silent} silent of ${asked}`,
)

console.log('\n5. the result is drawn from the reading')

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
// Against the sample rather than a round number. Every bet now sits inside
// the unsure band, so a year is only a hundred-odd coin tosses and no honest
// tolerance can be tighter than what that many of them can land within.
const error = Math.sqrt((meanChance * (1 - meanChance)) / year.length)
assert(
  'and a year of the real bets comes out where the readings said',
  Math.abs(meanChance - realised) < 3 * error,
  `read ${meanChance.toFixed(3)}, happened ${realised.toFixed(3)}, over ${year.length} with 3 errors at ${(3 * error).toFixed(3)}`,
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

console.log('\n6. the answer is not in the object before it is on the screen')

const example = year[0]
const theDay = new Date(example.day + 'T00:00:00')
for (const hour of [0, 12, 19, 23]) {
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

console.log('\n7. the window is one a person could actually be awake for')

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
    /^\d\d:\d\d$/.test(bet.sent),
    bet.sent,
  )
  assert(
    `${bet.day}: and it says which day it was`,
    bet.weekday.length > 5 && bet.day.length === 10,
  )
}

console.log('\n8. one quest, one price, both ways')

for (const worth of [2, 3, 4, 5]) {
  const right = resultOf('will', true, worth)
  const wrong = resultOf('will', false, worth)
  assert(`${worth}: reading them right is worth the quest`, right.net === worth)
  assert(`${worth}: reading them wrong costs the same`, wrong.net === -worth)
  assert(`${worth}: and the two are a mirror`, right.net === -wrong.net)
  assert(
    `${worth}: the two sides cannot both win`,
    resultOf('will', true, worth).won !== resultOf('wont', true, worth).won &&
      resultOf('will', false, worth).won !== resultOf('wont', false, worth).won,
  )
}

// What the symmetry costs, and why the band exists. Agreeing with a 90%
// reading would come out ahead nine times in ten for nothing; inside the
// band neither side is the better bet by more than a whisker.
const edge = (chance: number) => Math.abs(chance - (1 - chance))
assert(
  'outside the band one side is simply the better bet',
  edge(0.9) > 0.5 && edge(0.05) > 0.5,
)
const MOST_EDGE = 0.31
assert(
  'inside it neither side is worth much more than the other',
  edge(UNSURE_FROM) < MOST_EDGE && edge(UNSURE_TO) < MOST_EDGE,
  `${edge(UNSURE_FROM)} / ${edge(UNSURE_TO)}`,
)
assert(
  'and the real bets are all inside it',
  year.every((bet) => edge(bet.forecast.chance) < MOST_EDGE),
)

console.log('\n9. there is nothing to bet on without a crew')

assert('no crew, no bet', betFor(base, context(day(0), []), noon) === null)
assert('a bet day with a crew has one', betFor(base, context(firstDay), noon) !== null)
assert(
  'every reading a bet is taken against is a real one',
  friendForecaster.forecast(CREW[0], QUESTS[0]).chance > 0,
)

console.log('\n10. when a day has answered')

const theBet = year[0]
const resolvesAt = resolvesAtOn(theBet.day)
assert(
  'the resolve time is the same read off the day as read off the bet',
  resolvesAt === theBet.resolvesAt,
  `${resolvesAt} and ${theBet.resolvesAt}`,
)
const onItsDay = (hour: number, minute = 0) => {
  const d = new Date(theBet.day + 'T00:00:00')
  d.setHours(hour, minute)
  return d
}
assert(
  'a minute before, it has not',
  !hasResolved(theBet.day, onItsDay(Math.floor((resolvesAt - 1) / 60), (resolvesAt - 1) % 60)),
)
assert(
  'on the minute, it has',
  hasResolved(theBet.day, onItsDay(Math.floor(resolvesAt / 60), resolvesAt % 60)),
)
assert('a day gone by has answered whatever the hour', hasResolved('2020-01-01', onItsDay(0)))
assert('and a day to come has not', !hasResolved('2099-01-01', onItsDay(23, 59)))

console.log('\n11. the ledger is a week, and it is derived')

const placedOn = (over: Partial<PlacedBet> = {}): PlacedBet => ({
  betId: `${over.day ?? '2026-12-09'}-${over.memberId ?? 'marina'}-${over.questId ?? 'long-way'}`,
  day: '2026-12-09',
  memberId: 'marina',
  memberName: 'Marina',
  questId: 'long-way',
  questTitle: 'Take the long way',
  side: 'will',
  worth: 3,
  chance: 0.5,
  placedAt: 1,
  ...over,
})
const clockAt = new Date(2026, 11, 10, 23, 59)

const empty = betWeekFrom([], clockAt)
assert('a user who has bet nothing is at nothing', empty.net === 0)
assert('with nothing settled and nothing out', empty.settled.length === 0 && empty.open.length === 0)
assert('and no record either way', empty.won === 0 && empty.lost === 0)
assert('the week knows which week it is', empty.from === dayStamp(weekStart(clockAt)))

// It was a balance carried from the first day the app was opened. It is a
// week now, because the points it moves are a week's.
const lastWeek = betWeekFrom([placedOn({ day: '2026-12-03', betId: 'old' })], clockAt)
assert('last week’s bets are not in this week', lastWeek.net === 0, `${lastWeek.net}`)
assert('nor in its lists', lastWeek.settled.length === 0 && lastWeek.open.length === 0)

// An unresolved bet is always today's: betting on a day closes that
// afternoon, so there is no other way for one to still be out.
const morning = new Date(2026, 11, 10, 9, 0)
const waiting = betWeekFrom(
  [placedOn({ day: '2026-12-10', betId: 'today' })],
  morning,
)
assert('a bet whose day has not answered is out, not settled', waiting.open.length === 1)
assert('and it has moved nothing yet', waiting.net === 0)
assert('it is still this week’s', waiting.from === dayStamp(weekStart(morning)))

const happened = outcomeFor('2026-12-09', 'marina', 'long-way', 0.5)
const right = placedOn({ side: happened ? 'will' : 'wont' })
const wrong = placedOn({ side: happened ? 'wont' : 'will', betId: 'other' })
const rightly = betWeekFrom([right], clockAt)
const wrongly = betWeekFrom([wrong], clockAt)
assert('a bet read right is settled and won', rightly.won === 1 && rightly.lost === 0)
assert('and it is the quest’s worth on the week', rightly.net === 3, `${rightly.net}`)
assert('a bet read wrong lost', wrongly.lost === 1 && wrongly.won === 0)
assert('and it is the same number off it', wrongly.net === -3, `${wrongly.net}`)
assert('one of each cancels', betWeekFrom([right, wrong], clockAt).net === 0)
assert(
  'the settled list reads newest first',
  betWeekFrom(
    [placedOn({ placedAt: 1, betId: 'a' }), placedOn({ placedAt: 9, betId: 'b' })],
    clockAt,
  ).settled.map((row) => row.bet.betId).join(',') === 'b,a',
)

// The terms a bet was taken at cannot be revised afterwards. This is the
// property that makes it safe for the crew data to change under a week.
const triple = { day: '2026-12-09', memberId: 'marina', questId: 'long-way' }
assert(
  'a one-percent reading and a ninety-nine-percent one draw differently',
  outcomeFor(triple.day, triple.memberId, triple.questId, 0.01) === false &&
    outcomeFor(triple.day, triple.memberId, triple.questId, 0.99) === true,
)
assert(
  'and the week reads the chance stored with the bet, not a fresh one',
  betWeekFrom([placedOn({ ...triple, chance: 0.01 })], clockAt).settled[0].didIt !==
    betWeekFrom([placedOn({ ...triple, chance: 0.99 })], clockAt).settled[0].didIt,
)
assert(
  'and the worth stored with it, so nothing can re-price it',
  Math.abs(
    betWeekFrom(
      [placedOn({ ...triple, worth: 5, side: happened ? 'will' : 'wont' })],
      clockAt,
    ).net,
  ) === 5,
)

console.log('\n12. a refusal says which one it is')

const openBet = { ...theBet, state: 'open' as const }
assert('no bet today', refusalFor(null, undefined) === 'no-bet')
assert('not arrived yet', refusalFor({ ...theBet, state: 'upcoming' }, undefined) === 'upcoming')
assert('window gone', refusalFor({ ...theBet, state: 'locked' }, undefined) === 'closed')
assert('day answered', refusalFor({ ...theBet, state: 'settled' }, undefined) === 'closed')
assert('open and untaken', refusalFor(openBet, undefined) === null)
assert(
  'already in beats everything else it could say',
  refusalFor({ ...theBet, state: 'settled' }, placedOn()) === 'placed',
)
// There is no "short" any more: with no stake there is nothing to be short
// of, and a week that has gone negative is a week, not a locked door.
assert('a week in the red can still take a bet', refusalFor(openBet, undefined) === null)

console.log('\n13. what is written down is the choice and its terms')

const row = placedFrom(theBet, 'will', 1234)
assert('it names the bet it was on', row.betId === theBet.id && row.day === theBet.day)
assert(
  'and the person and the quest, in words',
  row.memberName === theBet.member.name && row.questTitle === theBet.quest.title,
)
assert('the side it went', row.side === 'will')
assert('what the quest was worth', row.worth === theBet.worth)
assert('the chance it was taken against', row.chance === theBet.forecast.chance)
assert('and when', row.placedAt === 1234)
assert(
  'the other side is written down the same way',
  placedFrom(theBet, 'wont').worth === theBet.worth,
)
assert(
  'nothing derivable is written down with it',
  !Object.keys(row).some((key) =>
    ['didIt', 'won', 'net', 'balance', 'returned', 'odds', 'stake'].includes(key),
  ),
  Object.keys(row).join(','),
)
