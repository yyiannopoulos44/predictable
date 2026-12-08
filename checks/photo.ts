import { checks } from './harness'
import { QUESTS } from '../src/data'
import { dayStamp } from '../src/services'
import type { AcceptedPhoto, PhotoSubmission } from '../src/services'
import {
  averageHash,
  hashDistance,
  photoReviewer,
  repeatOf,
  spread,
  GRID_SIDE,
} from '../src/services/photoReview'

/**
 * The reviewer that decides whether a quest counts. It is the only verdict
 * in this app that stops the user doing something, so the properties worth
 * holding are less about the arithmetic and more about the honesty: every
 * refusal names a check, the question it cannot answer is in the list rather
 * than missing from it, and nothing is ever quietly passed.
 */
const { assert } = checks('photo')

const now = new Date(2026, 11, 8, 14, 30)
const quest = QUESTS[0]
const CELLS = GRID_SIDE * GRID_SIDE

const photo = (over: Partial<PhotoSubmission> = {}): PhotoSubmission => ({
  name: 'shot.jpg',
  width: 1200,
  height: 1600,
  takenAt: now.getTime(),
  // A varied frame: nothing like a photograph, but it is the one property
  // the reviewer measures and it is above the floor.
  grid: Array.from({ length: CELLS }, (_, i) => (i * 37) % 256),
  ...over,
})

const review = (p: PhotoSubmission, accepted: AcceptedPhoto[] = []) =>
  photoReviewer.review(p, { quest, now, accepted })

const failures = (v: { checks: { id: string; state: string }[] }) =>
  v.checks.filter((c) => c.state === 'failed').map((c) => c.id)

console.log('\n1. the grid is read, not guessed at')

assert('a flat frame has no spread', spread(new Array(CELLS).fill(120)) === 0)
assert('an empty grid has no spread', spread([]) === 0)
assert(
  'a varied frame has some',
  spread(photo().grid) > 10,
  spread(photo().grid).toFixed(1),
)

const hash = averageHash(photo().grid)
assert('the hash has one bit per cell', hash.length === CELLS, `${hash.length}`)
assert('and it is only ever bits', /^[01]+$/.test(hash))
assert('a flat frame hashes to all ones', averageHash(new Array(CELLS).fill(9)) === '1'.repeat(CELLS))
assert('a hash is no distance from itself', hashDistance(hash, hash) === 0)
assert(
  'two different pictures are some distance apart',
  hashDistance(hash, averageHash(photo({ grid: photo().grid.slice().reverse() }).grid)) > 0,
)
assert(
  'hashes of different lengths are not compared',
  hashDistance(hash, '0101') === Number.POSITIVE_INFINITY,
)

console.log('\n2. a photograph the app has no reason to refuse')

const good = await review(photo())
assert('it is accepted', good.approved, good.summary)
assert('nothing failed', failures(good).length === 0, failures(good).join(', '))
assert('the verdict carries its hash', good.hash === hash)
assert(
  'and it says how many are waiting rather than claiming a clean sweep',
  good.summary.includes('waiting for a model'),
  good.summary,
)

console.log('\n3. every refusal names the check that caused it')

const refusals: [string, PhotoSubmission, string][] = [
  ['a file that would not open', photo({ width: 0, height: 0, grid: [] }), 'decodes'],
  ['an icon rather than a photograph', photo({ width: 64, height: 64 }), 'size'],
  ['a tall sliver', photo({ width: 1200, height: 100 }), 'size'],
  ['a flat colour', photo({ grid: new Array(CELLS).fill(120) }), 'detail'],
  ['a lens cap', photo({ grid: new Array(CELLS).fill(2) }), 'detail'],
  [
    'something out of the camera roll',
    photo({ takenAt: new Date(2026, 9, 29).getTime() }),
    'today',
  ],
]

for (const [label, submission, id] of refusals) {
  const verdict = await review(submission)
  assert(`${label} is refused`, !verdict.approved, verdict.summary)
  assert(
    `${label} fails on "${id}"`,
    failures(verdict).includes(id),
    failures(verdict).join(', ') || 'nothing failed',
  )
  const failed = verdict.checks.find((c) => c.id === id)!
  assert(
    `${label}: the refusal is the failed check, said out loud`,
    verdict.summary.startsWith(failed.label),
    verdict.summary,
  )
  assert(
    `${label}: and it carries the measurement`,
    failed.detail.trim().length > 0 && failed.detail.endsWith('.'),
    failed.detail,
  )
}

console.log('\n4. yesterday is yesterday wherever the clock is')

for (const [when, ok] of [
  [new Date(2026, 11, 8, 0, 0, 1), true],
  [new Date(2026, 11, 8, 23, 59, 59), true],
  [new Date(2026, 11, 7, 23, 59, 59), false],
  [new Date(2026, 11, 9, 0, 0, 1), false],
] as [Date, boolean][]) {
  const verdict = await review(photo({ takenAt: when.getTime() }))
  assert(
    `a file made at ${when.toTimeString().slice(0, 8)} on ${dayStamp(when)} ${ok ? 'counts' : 'does not'}`,
    !failures(verdict).includes('today') === ok,
  )
}

console.log('\n5. one photograph, one quest')

const mine: AcceptedPhoto[] = [
  { questId: 'cook-it', title: 'Cook the thing', hash },
]
const reused = await review(photo(), mine)
assert('the same shot a second time is refused', !reused.approved)
assert('and it says what it was already used for', reused.summary.includes('Cook the thing'), reused.summary)
assert('repeatOf finds it', repeatOf(hash, mine)?.questId === 'cook-it')
assert('and finds nothing in an empty ledger', repeatOf(hash, []) === null)

// The hash is the whole point of using one: a re-encode moves a few bits
// and the picture is still the same picture.
const nudged = hash.split('')
nudged[3] = nudged[3] === '1' ? '0' : '1'
nudged[40] = nudged[40] === '1' ? '0' : '1'
assert(
  'a picture that has been through a re-encode is still that picture',
  repeatOf(hash, [{ questId: 'x', title: 'X', hash: nudged.join('') }]) !== null,
)
const other = averageHash(photo().grid.slice().reverse())
assert(
  'and a different picture is not',
  repeatOf(other, mine) === null,
  `${hashDistance(other, hash)} bits apart`,
)

console.log('\n6. the question it cannot answer is in the list')

for (const [label, submission] of [
  ['an accepted photo', photo()],
  ['a refused one', photo({ grid: new Array(CELLS).fill(120) })],
] as [string, PhotoSubmission][]) {
  const verdict = await review(submission)
  const unjudged = verdict.checks.filter((c) => c.state === 'unjudged')
  assert(`${label} still lists what was not judged`, unjudged.length === 1)
  assert(
    `${label}: it is the one about what the picture shows`,
    unjudged[0]?.id === 'shows-the-quest',
  )
  assert(
    `${label}: and it names the quest a model would be asked about`,
    unjudged[0]?.detail.includes(quest.title),
    unjudged[0]?.detail,
  )
  assert(
    `${label}: every check carries a label and a detail`,
    verdict.checks.every((c) => c.label.trim() !== '' && c.detail.trim() !== ''),
  )
  assert(
    `${label}: no check is reported twice`,
    new Set(verdict.checks.map((c) => c.id)).size === verdict.checks.length,
  )
}

// The whole reason `unjudged` exists rather than a quiet pass: it must never
// be what holds a photograph up.
const stillFine = await review(photo())
assert(
  'a question nobody can answer does not refuse the photo',
  stillFine.approved && stillFine.checks.some((c) => c.state === 'unjudged'),
)
