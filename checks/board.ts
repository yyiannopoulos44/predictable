import { checks } from './harness'
import { CREW } from '../src/data'
import type { DailyReport } from '../src/data'
import { crewWeek, leaderboard, lifetimeFrom, myPredictability } from '../src/services'
import type { BoardSelf } from '../src/services'

/**
 * The leaderboard, which has now reversed twice.
 *
 * Phase 3 refused to draw one at all, on the grounds that any order is a
 * league table. Phase 10 drew one and ranked predictability. Phase 12 ranks
 * the week's points, by the user's decision, and prints the predictability
 * beside them.
 *
 * So the properties here are about which number decides the order and which
 * two are only printed. A board that let the streak into the sort, or that
 * quietly went back to sorting the predictability, would still render and
 * would still look right — it would just be rewarding something else.
 */
const { assert } = checks('board')

const NOW = new Date(2026, 11, 10, 23, 30)

const me: BoardSelf = {
  name: 'Nikos',
  initials: 'NP',
  streak: 3,
  showsStreak: true,
  points: 24,
  outOf: 40,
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

const days = filed(51, 50, 55)
const board = leaderboard(CREW, days, me, NOW)

console.log('\n1. the user brings the days they actually filed')

assert('nothing filed is no number at all', myPredictability([]) === null)
assert('one day is that day', myPredictability(filed(44)) === 44)
assert('three days are their mean', myPredictability(days) === 52)
assert('and it is rounded, not trailing', myPredictability(filed(50, 51)) === 51)

// The same figure is printed on the profile card, where it is the number
// beside a person's name. The point of it is that it has no window: the week
// on You is a week and the chart under it is a fortnight of sample data, so
// this is the only one of the three that can still say something new in
// March. Two screens calling a number "how predictable you are" and meaning
// two different averages is the thing this is here to prevent.
const lifetime = lifetimeFrom(days)
assert(
  'the profile card and the board print the same average',
  lifetime.predictability === board.find((row) => row.mine)?.predictability,
  `${lifetime.predictability}`,
)
assert('and it says how many days it is over', lifetime.days === days.length)
assert(
  'nothing filed is no number there either, and no days',
  lifetimeFrom([]).predictability === null && lifetimeFrom([]).days === 0,
)

// No window. A day filed in September counts exactly as much as last
// night's, which is what makes it a figure about a person rather than about
// a stretch of time.
// Ten and ten, because a window would have to be caught by weight rather
// than by presence: four days are inside any window worth having, and a
// check a seven-day cut would still pass is not a check about windows.
const old = filed(...Array(10).fill(90))
old.forEach((report, i) => {
  report.day = `2026-0${i < 5 ? 1 : 2}-${String(i + 1).padStart(2, '0')}`
})
const recent = filed(...Array(10).fill(50))
assert(
  'a day from months back counts as much as last night',
  lifetimeFrom([...old, ...recent]).predictability === 70,
  `${lifetimeFrom([...old, ...recent]).predictability}`,
)
assert(
  'and it is over every one of them, not a tail',
  lifetimeFrom([...old, ...recent]).days === 20,
)
assert(
  'and the order they are held in changes nothing',
  lifetimeFrom([...recent, ...old]).predictability ===
    lifetimeFrom([...old, ...recent]).predictability,
)
assert(
  'a long history moves slowly, which is the point of it',
  Math.abs(
    lifetimeFrom([...filed(...Array(60).fill(50)), ...filed(100)]).predictability! - 50,
  ) <= 1,
  `${lifetimeFrom([...filed(...Array(60).fill(50)), ...filed(100)]).predictability}`,
)

console.log('\n2. the most points this week is first')

assert('everybody is on it', board.length === CREW.length + 1, `${board.length}`)
assert('the user is on it exactly once', board.filter((r) => r.mine).length === 1)
for (let i = 1; i < board.length; i++) {
  assert(
    `${board[i - 1].name} has no fewer points than ${board[i].name}`,
    board[i - 1].points >= board[i].points,
    `${board[i - 1].points} then ${board[i].points}`,
  )
}
assert(
  'ranks run 1, 2, 3 with no gaps',
  board.every((row, i) => row.rank === i + 1),
  board.map((r) => r.rank).join(','),
)
assert(
  'and the top of the board is the biggest week on it',
  board[0].points === Math.max(...board.map((r) => r.points)),
  `${board[0].points}`,
)

// Each crew row is that person's own week, not a number from somewhere else.
for (const row of board) {
  if (row.mine) continue
  const member = CREW.find((m) => m.id === row.id)!
  const week = crewWeek(member, NOW)
  assert(`${member.name}'s row is their own week`, row.points === week.got, `${row.points} vs ${week.got}`)
  assert(`and the scale beside it is too`, row.outOf === week.of)
}

console.log('\n3. the user climbs by doing the quests')

const climbed = leaderboard(CREW, days, { ...me, points: 70 }, NOW)
const sank = leaderboard(CREW, days, { ...me, points: 0 }, NOW)
assert('a full week puts the user at the top', climbed[0]?.mine === true, climbed[0]?.name)
assert(
  'an empty one puts them at the bottom',
  sank[sank.length - 1]?.mine === true,
  sank.map((r) => `${r.name} ${r.points}`).join(' > '),
)
assert(
  'and the crew keep their own order either way',
  climbed.filter((r) => !r.mine).map((r) => r.id).join() ===
    sank.filter((r) => !r.mine).map((r) => r.id).join(),
)

console.log('\n4. predictability is printed and no longer ranked')

// The reversal itself. It cannot be stated by scrambling the number and
// asking for the same order, the way the streak can: predictability is an
// input to the forecaster — the most readable person in the crew is the
// least likely to do the most disruptive quest — so moving it moves what
// people did, and the board moves with them. What the sort must not do is
// read it directly, and that is checkable exactly.
const expected = [...board].sort(
  (a, b) => b.points - a.points || a.name.localeCompare(b.name),
)
assert(
  'the order is the points and then the name, and nothing else',
  board.map((r) => r.id).join() === expected.map((r) => r.id).join(),
  board.map((r) => `${r.name} ${r.points}`).join(' > '),
)

// A board where two people are level on points is where the old sort would
// still show: it would put the harder-to-read one first, and this one does
// not.
const level = board.filter((r) => !r.mine).slice(0, 2)
if (level.length === 2 && level[0].points === level[1].points) {
  assert(
    'level on points, the alphabet decides and not the reading',
    level[0].name.localeCompare(level[1].name) <= 0,
    `${level[0].name} ${level[0].predictability} then ${level[1].name} ${level[1].predictability}`,
  )
}

assert(
  'and the user’s own predictability does not move them',
  leaderboard(CREW, filed(99, 99), me, NOW).map((r) => r.id).join() ===
    board.map((r) => r.id).join(),
)
assert(
  'it is still on every crew row',
  board.filter((r) => !r.mine).every((r) => typeof r.predictability === 'number'),
)
assert(
  'with the weight behind it',
  board.filter((r) => !r.mine).every((r) => r.days > 0),
)

// Why it is still worth printing: it is the thing the forecaster weighs the
// hardest quests against, so the same person read as unmissable gets less
// done than the same person read as a stranger.
const subject = CREW[0]
const weeks = (predictability: number) => {
  let total = 0
  for (let i = 0; i < 26; i += 1) {
    total += crewWeek(
      { ...subject, predictability },
      new Date(2026, 0, 5 + i * 7, 23, 30),
    ).got
  }
  return total
}
const read = weeks(95)
const unread = weeks(20)
assert(
  'the most readable version of somebody gets less done than the least',
  read < unread,
  `${read} vs ${unread} over half a year`,
)

console.log('\n5. the streak is printed and never ranked')

const scrambled = CREW.map((m, i) => ({ ...m, streak: (i * 97) % 53 }))
assert(
  'changing everybody’s run changes nothing about the order',
  leaderboard(scrambled, days, me, NOW).map((r) => r.id).join() ===
    board.map((r) => r.id).join(),
)
assert(
  'and changing the user’s does not move them either',
  leaderboard(CREW, days, { ...me, streak: 999 }, NOW).map((r) => r.id).join() ===
    board.map((r) => r.id).join(),
)
const broken = CREW.filter((m) => m.streak === 0)
assert('somebody in the crew has no run at all', broken.length > 0)
assert(
  'and somebody has a long one they chose to show',
  CREW.some((m) => m.streak > 20 && m.sharesStreak),
)

console.log('\n6. a run is on the board because its owner put it there')

for (const row of board) {
  if (row.mine) continue
  const member = CREW.find((m) => m.id === row.id)!
  assert(
    `${member.name}'s run is shown only if they share it`,
    (row.streak === null) === !member.sharesStreak,
  )
}
assert(
  'the user keeps their own switch',
  leaderboard(CREW, days, { ...me, showsStreak: false }, NOW).find((r) => r.mine)
    ?.streak === null,
)
assert('somebody in the crew still hides theirs', CREW.some((m) => !m.sharesStreak))

console.log('\n7. a week with nothing in it is a place, not a hole')

// Under the old sort a user with no filed days had no number and sat
// unranked, because a zero predictability up there would have read as the
// best score on the board. Zero points reads as what it is, so everybody
// has a place from Monday morning.
const fresh = leaderboard(CREW, [], { ...me, points: 0, outOf: 0 }, NOW)
const mine = fresh.find((r) => r.mine)!
assert('a user who has filed nothing still has a rank', mine.rank > 0, `${mine.rank}`)
assert('their predictability is the thing that is missing', mine.predictability === null)
assert('and they have no days behind it', mine.days === 0)
assert('every row on the board is ranked', fresh.every((r) => r.rank > 0))

console.log('\n8. the order never wobbles')

const flat = CREW.map((m) => ({ ...m, predictability: 60 }))
const once = leaderboard(flat, days, me, NOW).map((r) => r.name)
const again = leaderboard(flat, days, me, NOW).map((r) => r.name)
assert('two readings of one board agree', once.join() === again.join())

// Ties: everybody on nothing, so only the names are left to sort on.
const tied = leaderboard(CREW, [], { ...me, points: 0 }, new Date(2026, 11, 7, 0, 1))
assert(
  'a board of equal weeks falls out alphabetically',
  tied.every((row, i) => i === 0 || tied[i - 1].name.localeCompare(row.name) <= 0),
  tied.map((r) => `${r.name} ${r.points}`).join(' > '),
)
assert('an empty crew still has the user in it', leaderboard([], days, me, NOW).length === 1)
assert(
  'and an empty crew with nothing filed still does',
  leaderboard([], [], me, NOW).length === 1,
)
