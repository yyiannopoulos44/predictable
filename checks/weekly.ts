import { checks } from './harness'
import { CATEGORIES, HISTORY } from '../src/data'
import type { CheckIn, Prediction } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { profileService } from '../src/services/profileService'

/**
 * This week against last, which is what replaced the streak on You. Two
 * things have to hold for that swap to have been worth making: the two
 * numbers are on the same scale as a single day, and the sample history can
 * actually produce a difference worth printing.
 */
const { assert } = checks('weekly')

const predictabilityOf = (d: { total: number; defied: number; avgConfidence: number }) =>
  Math.round(
    ((d.total - d.defied) * d.avgConfidence + d.defied * (100 - d.avgConfidence)) /
      Math.max(1, d.total),
  )
const mean = (days: typeof HISTORY) =>
  days.length === 0
    ? 0
    : Math.round(days.reduce((sum, d) => sum + predictabilityOf(d), 0) / days.length)

console.log('\n1. the history is two whole weeks, and no day is today')

const offsets = HISTORY.map((d) => d.daysAgo).sort((a, b) => a - b)
assert('fourteen days are stored', HISTORY.length === 14, `${HISTORY.length}`)
assert('each day once', new Set(offsets).size === offsets.length)
assert('none of them is today', offsets.every((o) => o >= 1), `${offsets[0]}`)
assert('and none is older than a fortnight', offsets.every((o) => o <= 14))
for (const d of HISTORY) {
  assert(`day ${d.daysAgo}: breaks cannot outnumber predictions`, d.defied <= d.total)
  assert(`day ${d.daysAgo}: a confidence is a percentage`, d.avgConfidence >= 0 && d.avgConfidence <= 100)
  assert(`day ${d.daysAgo}: it says what it was about`, d.categories.length > 0)
  assert(
    `day ${d.daysAgo}: and about things the app knows`,
    d.categories.every((c) => (CATEGORIES as readonly string[]).includes(c)),
  )
}

console.log('\n2. the windows are the last seven days and the seven before')

const week = profileService.weeklyComparison()
const recent = HISTORY.filter((d) => d.daysAgo >= 1 && d.daysAgo <= 7)
const previous = HISTORY.filter((d) => d.daysAgo >= 8 && d.daysAgo <= 14)
assert('both windows hold seven days', recent.length === 7 && previous.length === 7,
  `${recent.length} and ${previous.length}`)
assert('this week is the mean of the last seven', week.thisWeek === mean(recent),
  `${week.thisWeek} vs ${mean(recent)}`)
assert('last week is the mean of the seven before', week.lastWeek === mean(previous),
  `${week.lastWeek} vs ${mean(previous)}`)
assert('the change is the difference, signed', week.change === week.thisWeek - week.lastWeek,
  `${week.change}`)
assert('both numbers are on a 0–100 scale',
  [week.thisWeek, week.lastWeek].every((n) => n >= 0 && n <= 100),
  `${week.thisWeek} / ${week.lastWeek}`)
assert('asking twice gives the same answer',
  JSON.stringify(profileService.weeklyComparison()) === JSON.stringify(week))

console.log('\n3. a week reads on the same scale as a day')

// A history day keeps only its mean confidence, so a day of three
// predictions at that confidence is the live equivalent. If the two
// disagreed, the week on You would not be comparable with the day on
// Results, and the screens would be quietly arguing.
for (const d of HISTORY) {
  const ps: Prediction[] = Array.from({ length: d.total }, (_, i) => ({
    ...predictionEngine.predictionsFor(new Date(2026, 11, 8), null)[0],
    id: `h${i}`,
    confidence: d.avgConfidence,
  }))
  const checkIn: CheckIn = Object.fromEntries(
    ps.map((p, i) => [p.id, i < d.defied ? 'defied' : 'hit']),
  )
  const live = predictionEngine.score(ps, checkIn, 0)!
  assert(
    `day ${d.daysAgo}: the stored day rescores to what a live day would`,
    live.predictability === predictabilityOf(d),
    `${live.predictability} vs ${predictabilityOf(d)}`,
  )
}

const average = profileService.averagePredictability()
assert('the average is on the same scale', average >= 0 && average <= 100, `${average}`)
assert(
  'and sits between the two weeks',
  average >= Math.min(week.thisWeek, week.lastWeek) - 1 &&
    average <= Math.max(week.thisWeek, week.lastWeek) + 1,
  `${average} against ${week.lastWeek}–${week.thisWeek}`,
)

console.log('\n4. "new this week" has to be able to fire')

assert(
  'the sample history gives the user something new this week',
  week.newCategories.length > 0,
  'last week covered every category, so the line is dead',
)
assert(
  'but not every category, or it says nothing',
  week.newCategories.length < CATEGORIES.length,
  `${week.newCategories.length} of ${CATEGORIES.length}`,
)
const before = new Set(previous.flatMap((d) => d.categories))
const now = new Set(recent.flatMap((d) => d.categories))
for (const c of week.newCategories) {
  assert(`"${c}" was actually guessed about this week`, now.has(c))
  assert(`"${c}" was not guessed about last week`, !before.has(c))
}
for (const c of now) {
  if (before.has(c)) continue
  assert(`"${c}" is new and said to be new`, week.newCategories.includes(c))
}
assert('nothing is listed twice',
  new Set(week.newCategories).size === week.newCategories.length)

console.log('\n5. the history reads back as rows a screen can print')

const rows = profileService.history()
assert('every stored day comes back', rows.length === HISTORY.length)
assert('newest first', rows.every((r, i) => i === 0 || rows[i - 1].daysAgo <= r.daysAgo),
  rows.map((r) => r.daysAgo).join(','))
for (const row of rows) {
  assert(`day ${row.daysAgo}: it has a label`, row.label.trim().length > 0)
  assert(`day ${row.daysAgo}: and a score on the same scale`,
    row.predictability >= 0 && row.predictability <= 100)
  assert(`day ${row.daysAgo}: dated by its offset`,
    Math.round((Date.now() - row.date.getTime()) / 86_400_000) === row.daysAgo,
    `${row.date.toDateString()}`)
}
assert('yesterday is named, not dated', rows.find((r) => r.daysAgo === 1)?.label === 'Yesterday')

console.log(`this week ${week.thisWeek}, last week ${week.lastWeek} (${week.change >= 0 ? '+' : ''}${week.change}); new: ${week.newCategories.join(', ')}`)
