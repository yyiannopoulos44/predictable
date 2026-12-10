import { checks } from './harness'
import { CREW } from '../src/data'
import type { DailyReport } from '../src/data'
import { leaderboard, myPredictability } from '../src/services'
import type { BoardSelf } from '../src/services'

/**
 * The leaderboard, which reverses a rule this app held for seven phases.
 *
 * So the properties here are mostly about the direction it runs in and the
 * one thing it must not rank on. A board sorted the other way round, or one
 * that let the streak into the sort, would still render and would still look
 * right — it would just be rewarding the opposite of what the app is for.
 */
const { assert } = checks('board')

const me: BoardSelf = {
  name: 'Nikos',
  initials: 'NP',
  streak: 3,
  showsStreak: true,
}

const filed = (...scores: number[]): DailyReport[] =>
  scores.map(
    (predictability, i) =>
      ({
        day: `2026-12-${String(i + 1).padStart(2, '0')}`,
        filedAt: 0,
        predictability,
        points: 0,
        outOf: 10,
        defied: 0,
        total: 3,
        predictions: [],
        quests: [],
        categories: [],
      }) as DailyReport,
  )

console.log('\n1. the user brings the days they actually filed')

assert('nothing filed is no number at all', myPredictability([]) === null)
assert('one day is that day', myPredictability(filed(44)) === 44)
assert('three days are their mean', myPredictability(filed(51, 50, 55)) === 52)
assert('and it is rounded, not trailing', myPredictability(filed(50, 51)) === 51)

console.log('\n2. less predictable is higher')

const board = leaderboard(CREW, filed(51, 50, 55), me)

assert('everybody is on it', board.length === CREW.length + 1, `${board.length}`)
assert('the user is on it exactly once', board.filter((r) => r.mine).length === 1)
for (let i = 1; i < board.length; i++) {
  const before = board[i - 1]
  const row = board[i]
  if (before.predictability === null || row.predictability === null) continue
  assert(
    `${before.name} is no more predictable than ${row.name}`,
    before.predictability <= row.predictability,
    `${before.predictability} then ${row.predictability}`,
  )
}
assert(
  'ranks run 1, 2, 3 with no gaps',
  board
    .filter((r) => r.rank !== null)
    .every((r, i) => r.rank === i + 1),
)
assert(
  'the least predictable person is first',
  board[0]?.predictability === Math.min(...CREW.map((m) => m.predictability), 52),
  `${board[0]?.predictability}`,
)

console.log('\n3. the streak is printed and never ranked')

// The data has to be able to say this out loud, or the rule is a comment.
// The longest run on the board belongs to the person at the bottom of it.
const longest = [...CREW].sort((a, b) => b.streak - a.streak)[0]
assert(
  'the longest run in the crew is shown by its owner',
  longest.sharesStreak,
  `${longest.name} ${longest.streak}`,
)
assert(
  'and that person is the most predictable of them',
  CREW.every((m) => m.predictability <= longest.predictability),
  `${longest.name} ${longest.predictability}`,
)
const broken = CREW.filter((m) => m.streak === 0)
assert('somebody has no run at all', broken.length > 0)
assert(
  'and they are harder to read than the one with the longest',
  broken.every((m) => m.predictability < longest.predictability),
)

// The property itself: move every streak around and the order must not care.
const scrambled = CREW.map((m, i) => ({ ...m, streak: (i * 97) % 53 }))
assert(
  'changing everybody’s run changes nothing about the order',
  leaderboard(scrambled, filed(51, 50, 55), me)
    .map((r) => r.id)
    .join(',') === board.map((r) => r.id).join(','),
)
assert(
  'and changing the user’s does not move them either',
  leaderboard(CREW, filed(51, 50, 55), { ...me, streak: 999 })
    .map((r) => r.id)
    .join(',') === board.map((r) => r.id).join(','),
)

console.log('\n4. a run is on the board because its owner put it there')

for (const row of leaderboard(CREW, filed(60), me)) {
  if (row.mine) continue
  const member = CREW.find((m) => m.id === row.id)!
  assert(
    `${member.name}'s run is shown only if they share it`,
    (row.streak === null) === !member.sharesStreak,
  )
}
assert(
  'the user keeps their own switch',
  leaderboard(CREW, filed(60), { ...me, showsStreak: false }).find((r) => r.mine)
    ?.streak === null,
)
assert(
  'somebody in the crew still hides theirs',
  CREW.some((m) => !m.sharesStreak),
)

console.log('\n5. nobody with nothing behind them is ranked')

const fresh = leaderboard(CREW, [], me)
const mine = fresh.find((r) => r.mine)!
assert('a user who has filed nothing has no number', mine.predictability === null)
assert('and no rank', mine.rank === null)
assert('and no days', mine.days === 0)
assert(
  'they sit at the bottom rather than the top',
  fresh[fresh.length - 1]?.mine === true,
  fresh.map((r) => r.name).join(' > '),
)
assert(
  'everybody else is still ranked around them',
  fresh.filter((r) => r.rank !== null).length === CREW.length,
)

console.log('\n6. the order never wobbles')

const twins = CREW.map((m) => ({ ...m, predictability: 60 }))
const once = leaderboard(twins, filed(60), me).map((r) => r.name)
const again = leaderboard(twins, filed(60), me).map((r) => r.name)
assert('a board of identical scores is still stable', once.join(',') === again.join(','))
assert(
  'and ties fall out alphabetically',
  once.every((name, i) => i === 0 || once[i - 1].localeCompare(name) <= 0),
  once.join(' > '),
)
assert('an empty crew still has the user in it', leaderboard([], filed(60), me).length === 1)
assert('and an empty crew with nothing filed still does', leaderboard([], [], me).length === 1)
