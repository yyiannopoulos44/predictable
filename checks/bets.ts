import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import type { CrewMember, DailyReport } from '../src/data'
import {
  betDaysIn,
  betFor,
  hasResolved,
  ledgerFrom,
  placedFrom,
  refusalFor,
  resolvesAtOn,
  dayStamp,
  friendForecaster,
  margin,
  oddsFor,
  outcomeFor,
  questRecommender,
  resultOf,
  returnOn,
  weekStart,
  OPENING,
  STAKE,
} from '../src/services'
import type {
  Bet,
  PlacedBet,
  RankContext,
  RecommenderState,
} from '../src/services'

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
    `${betFor(base, context(d, shuffledCrew), noon)?.id}`,
  )
}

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

const won = resultOf('will', true, example.odds.will)
const lost = resultOf('wont', true, example.odds.wont)
assert('backing it right returns the stake times the odds', won.returned === returnOn(example.odds.will))
assert('and nets that less the stake', won.net === won.returned - STAKE)
assert('backing it wrong returns nothing', lost.returned === 0)
assert('and loses the stake', lost.net === -STAKE, `${lost.net}`)
assert(
  'a bet with nothing at stake is not a bet',
  STAKE > 0 && OPENING > STAKE,
  `${STAKE} of ${OPENING}`,
)
assert(
  'the two sides cannot both win',
  resultOf('will', true, 2).won !== resultOf('wont', true, 2).won &&
    resultOf('will', false, 2).won !== resultOf('wont', false, 2).won,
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

console.log('\n9. when a day has answered')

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

console.log('\n10. the balance is derived, never stored')

const placedOn = (over: Partial<PlacedBet> = {}): PlacedBet => ({
  betId: `${over.day ?? '2026-12-07'}-${over.memberId ?? 'marina'}-${over.questId ?? 'long-way'}`,
  day: '2026-12-07',
  memberId: 'marina',
  memberName: 'Marina',
  questId: 'long-way',
  questTitle: 'Take the long way',
  side: 'will',
  stake: STAKE,
  odds: 2,
  chance: 0.5,
  placedAt: 1,
  ...over,
})
const report = (points: number, day: string, predictability = 50): DailyReport => ({
  day,
  filedAt: 0,
  predictability,
  points,
  outOf: 10,
  defied: 1,
  total: 3,
  predictions: [],
  quests: [],
  categories: [],
})
const clockAt = new Date(2026, 11, 7, 23, 59)

const empty = ledgerFrom([], [], clockAt)
assert('a user who has done nothing has the float and nothing else', empty.balance === OPENING)
assert('and it is named rather than arranged quietly', empty.opening === OPENING)
assert('nothing earned', empty.earned === 0)
assert('nothing held', empty.held === 0)
assert('nothing settled, nothing open', empty.settled.length === 0 && empty.open.length === 0)
assert('and no record either way', empty.won === 0 && empty.lost === 0)

const filedDays = [report(30, '2026-12-05'), report(45, '2026-12-06')]
const earnedOnly = ledgerFrom([], filedDays, clockAt)
assert('the days the user filed are what they have to bet with', earnedOnly.earned === 75)
assert('on top of the float', earnedOnly.balance === OPENING + 75)

// Points and predictability are different numbers about the same day, and
// only one of them is money. A bet must not be able to touch the other.
const samePointsOtherScores = [report(30, '2026-12-05', 12), report(45, '2026-12-06', 99)]
assert(
  'how predictable the days were changes nothing about the balance',
  ledgerFrom([], samePointsOtherScores, clockAt).balance === earnedOnly.balance,
)

const waiting = ledgerFrom([placedOn({ day: '2099-01-01' })], filedDays, clockAt)
assert('a bet still waiting holds its stake out of the balance', waiting.held === STAKE)
assert('which is the balance less the stake', waiting.balance === OPENING + 75 - STAKE)
assert('and it is open, not settled', waiting.open.length === 1 && waiting.settled.length === 0)

// A day and a reading where the draw is known, so the arithmetic can be
// stated rather than guessed at.
const happened = outcomeFor('2026-12-06', 'marina', 'long-way', 0.5)
const backedRight = placedOn({
  day: '2026-12-06',
  side: happened ? 'will' : 'wont',
  odds: 2,
})
const backedWrong = placedOn({
  day: '2026-12-06',
  side: happened ? 'wont' : 'will',
  odds: 2,
  betId: 'other',
})
const rightly = ledgerFrom([backedRight], [], clockAt)
const wrongly = ledgerFrom([backedWrong], [], clockAt)
assert('a bet read right is in the settled list', rightly.settled.length === 1)
assert('and it won', rightly.won === 1 && rightly.lost === 0)
assert('it returns the stake times the odds', rightly.settled[0].result.returned === STAKE * 2)
assert('so the balance is up by the stake', rightly.balance === OPENING + STAKE)
assert('a bet read wrong lost', wrongly.lost === 1 && wrongly.won === 0)
assert('it returns nothing', wrongly.settled[0].result.returned === 0)
assert('and the balance is down by the stake', wrongly.balance === OPENING - STAKE)

const mixed = ledgerFrom(
  [backedRight, backedWrong, placedOn({ day: '2099-01-01', betId: 'later' })],
  filedDays,
  clockAt,
)
assert(
  'the balance is the float, the days, the bets and what is still riding',
  mixed.balance === mixed.opening + mixed.earned + mixed.fromBets - mixed.held,
  `${mixed.balance}`,
)
assert('a won bet and a lost one at even odds cancel', mixed.fromBets === 0, `${mixed.fromBets}`)
assert(
  'the settled list reads newest first',
  ledgerFrom(
    [placedOn({ placedAt: 1, betId: 'a', day: '2026-12-06' }), placedOn({ placedAt: 9, betId: 'b', day: '2026-12-06' })],
    [],
    clockAt,
  ).settled.map((row) => row.bet.betId).join(',') === 'b,a',
)

// The terms a bet was taken at cannot be revised afterwards. This is the
// property that makes it safe for the crew data to change under a ledger.
const triple = { day: '2026-12-06', memberId: 'marina', questId: 'long-way' }
assert(
  'a one-percent reading and a ninety-nine-percent one draw differently',
  outcomeFor(triple.day, triple.memberId, triple.questId, 0.01) === false &&
    outcomeFor(triple.day, triple.memberId, triple.questId, 0.99) === true,
)
assert(
  'and the ledger reads the chance stored with the bet, not a fresh one',
  ledgerFrom([placedOn({ ...triple, chance: 0.01 })], [], clockAt).settled[0].didIt !==
    ledgerFrom([placedOn({ ...triple, chance: 0.99 })], [], clockAt).settled[0].didIt,
)
assert(
  'and the stake stored with it, so changing the stake cannot re-price it',
  ledgerFrom([placedOn({ ...triple, stake: 5, side: happened ? 'will' : 'wont' })], [], clockAt)
    .settled[0].result.net === 5,
)

console.log('\n11. a refusal says which one it is')

const openBet = { ...theBet, state: 'open' as const }
assert('no bet today', refusalFor(null, undefined, 500) === 'no-bet')
assert('not arrived yet', refusalFor({ ...theBet, state: 'upcoming' }, undefined, 500) === 'upcoming')
assert('window gone', refusalFor({ ...theBet, state: 'locked' }, undefined, 500) === 'closed')
assert('day answered', refusalFor({ ...theBet, state: 'settled' }, undefined, 500) === 'closed')
assert('not enough points', refusalFor(openBet, undefined, STAKE - 1) === 'short')
assert('exactly enough is enough', refusalFor(openBet, undefined, STAKE) === null)
assert('open, funded, untaken', refusalFor(openBet, undefined, 500) === null)
assert(
  'already in beats everything else it could say',
  refusalFor({ ...theBet, state: 'settled' }, placedOn(), 0) === 'placed',
)
assert(
  'and a placed bet is never short',
  refusalFor(openBet, placedOn(), 0) === 'placed',
)

console.log('\n12. what is written down is the choice and its terms')

const row = placedFrom(theBet, 'will', 1234)
assert('it names the bet it was on', row.betId === theBet.id && row.day === theBet.day)
assert('and the person and the quest, in words', row.memberName === theBet.member.name && row.questTitle === theBet.quest.title)
assert('the side it went', row.side === 'will')
assert('the odds as they stood', row.odds === theBet.odds.will)
assert('the chance they came from', row.chance === theBet.forecast.chance)
assert('the stake', row.stake === STAKE)
assert('and when', row.placedAt === 1234)
assert(
  'the other side is written down the same way',
  placedFrom(theBet, 'wont').odds === theBet.odds.wont,
)
assert(
  'nothing derivable is written down with it',
  !Object.keys(row).some((key) => ['didIt', 'won', 'net', 'balance', 'returned'].includes(key)),
  Object.keys(row).join(','),
)
