import { checks } from './harness'
import type { DailyReport } from '../src/data'
import { accountedFor, dayStamp, streakFrom } from '../src/services'

/**
 * Days in a row. The app refused to count this for three phases and now
 * does, which makes the rules worth holding down: what counts, what does
 * not, that an unfinished day has not been missed — and above all that the
 * number can fall. A streak that cannot break is not a streak, and the day
 * off it buys would be protecting nothing.
 */
const { assert } = checks('streak')

const NOW = new Date(2026, 11, 8)
const back = (n: number) =>
  dayStamp(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n))

const report = (day: string): DailyReport => ({
  day,
  filedAt: Date.now(),
  predictability: 55,
  points: 6,
  outOf: 10,
  defied: 1,
  total: 3,
  predictions: [],
  quests: [],
  categories: [],
})

console.log('\n1. it counts what this user did, and nothing else')

const fresh = streakFrom([], [], NOW)
assert('a user who has filed nothing has no run', fresh.days === 0, `${fresh.days}`)
assert('and no best either', fresh.best === 0, `${fresh.best}`)
assert('today is not in it', fresh.today === false)
assert('nothing is accounted for', accountedFor([], []).size === 0)

// The sample fortnight is stored as offsets from today, so yesterday is
// always covered by it. Folding it in would pin the streak at 14 whatever
// day you asked, which is the version this replaced.
for (const day of [new Date(2026, 11, 9), new Date(2027, 5, 1), new Date(2030, 0, 1)]) {
  assert(
    `${day.toDateString()}: the sample history does not prop the streak up`,
    streakFrom([], [], day).days === 0,
  )
}

console.log('\n2. an unfinished day has not been missed')

// The whole reason the run is measured from yesterday when today is open.
// A streak that broke at breakfast would push the user to file early, which
// is exactly the kind of number this app is suspicious of.
const sinceYesterday = streakFrom([report(back(1)), report(back(2))], [], NOW)
assert('an open today leaves the run alone', sinceYesterday.days === 2, `${sinceYesterday.days}`)
assert('and says today is not in yet', sinceYesterday.today === false)

const filedToday = streakFrom([report(back(0)), report(back(1)), report(back(2))], [], NOW)
assert('filing today adds one', filedToday.days === 3, `${filedToday.days}`)
assert('and says today is in', filedToday.today === true)
assert(
  'filing today twice is still one day',
  streakFrom([report(back(0)), report(back(0))], [], NOW).days === 1,
)

console.log('\n3. a gap is a gap, and the number falls')

// Nothing on day 3, so days 4 and 5 cannot join the run.
const across = streakFrom(
  [report(back(1)), report(back(2)), report(back(4)), report(back(5))],
  [],
  NOW,
)
assert('a run on the far side of a gap does not join this one', across.days === 2,
  `${across.days}`)
assert('but the longer run is remembered as the best', across.best === 2, `${across.best}`)

const missed = streakFrom([report(back(2)), report(back(3)), report(back(4))], [], NOW)
assert('a day nobody filed breaks it the day after', missed.days === 0, `${missed.days}`)
assert('and the best run survives the break', missed.best === 3, `${missed.best}`)
assert('the best is never below the current run', missed.best >= missed.days)

console.log('\n4. a day a wild card bought counts as turned up for')

const run = [report(back(2)), report(back(3))]
assert('without the day off the run is broken', streakFrom(run, [], NOW).days === 0)
assert(
  'the day off carries it over yesterday',
  streakFrom(run, [back(1)], NOW).days === 3,
  `${streakFrom(run, [back(1)], NOW).days}`,
)
assert('a day off on today puts today in', streakFrom(run, [back(0), back(1)], NOW).today === true)
assert(
  'a day off in the middle joins the two sides',
  streakFrom([report(back(0)), report(back(2))], [back(1)], NOW).days === 3,
)
assert(
  'a day off alone is still a day',
  streakFrom([], [back(0)], NOW).days === 1,
)
assert(
  'a day counted both ways is still one day',
  streakFrom([report(back(0))], [back(0)], NOW).days === 1,
)

console.log('\n5. it says the same thing every time it is asked')

for (let i = 0; i < 10; i++) {
  const again = streakFrom([report(back(0)), report(back(1)), report(back(2))], [], NOW)
  assert('the same days give the same run', again.days === filedToday.days)
  assert('and the same best', again.best === filedToday.best)
}

console.log(`a fresh user starts at ${fresh.days}; three filed days read as ${filedToday.days}`)
