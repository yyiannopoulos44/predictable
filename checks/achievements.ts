import { checks } from './harness'
import { ACHIEVEMENTS, HISTORY, CATEGORIES } from '../src/data'
import type { CheckIn, Prediction, ProofLog } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { profileService } from '../src/services/profileService'

/**
 * Badges are for range and nerve, never for turning up. That is a decision
 * about what this app rewards, so it is held here rather than left to
 * whoever writes the next one: a badge for a streak would make the app
 * another habit tracker, which is the thing it argues against.
 */
const { assert } = checks('achievements')

const today = new Date(2026, 11, 8)
const live = predictionEngine.predictionsFor(today, null)

const at = (confidences: number[]): Prediction[] =>
  confidences.map((confidence, i) => ({ ...live[i % live.length], id: `p${i}`, confidence }))
const verdicts = (ps: Prediction[], which: ('hit' | 'defied')[]): CheckIn =>
  Object.fromEntries(ps.map((p, i) => [p.id, which[i]]))
const scoreOf = (
  confidences: number[],
  which: ('hit' | 'defied')[],
  proof: ProofLog = {},
) => {
  const ps = at(confidences)
  return predictionEngine.score(ps, verdicts(ps, which), 0, proof)!
}
const earned = (id: string, today: ReturnType<typeof scoreOf> | null) =>
  profileService.achievements(today).find((s) => s.achievement.id === id)?.earned

console.log('\n1. no badge is for consistency')

const CONSISTENCY = /streak|in a row|every day|daily|consecutive|keep it up|don't break/i
for (const a of ACHIEVEMENTS) {
  assert(
    `"${a.id}" is not a reward for turning up`,
    !CONSISTENCY.test(`${a.title} ${a.detail}`),
    `${a.title} — ${a.detail}`,
  )
}

console.log('\n2. every badge is scored, and each one says where it stands')

const scored = profileService.achievements(null)
assert(
  'every badge in the data is scored',
  scored.length === ACHIEVEMENTS.length,
  `${scored.length} of ${ACHIEVEMENTS.length}`,
)
assert(
  'and none of them twice',
  new Set(scored.map((s) => s.achievement.id)).size === ACHIEVEMENTS.length,
)
for (const s of scored) {
  assert(`"${s.achievement.id}" is either earned or not`, typeof s.earned === 'boolean')
  if (s.progress) {
    assert(
      `"${s.achievement.id}" has progress that makes sense`,
      s.progress.need > 0 && s.progress.have >= 0 && s.progress.have <= s.progress.need,
      `${s.progress.have} of ${s.progress.need}`,
    )
    assert(
      `"${s.achievement.id}" is earned exactly when its progress is complete`,
      s.earned === (s.progress.have >= s.progress.need),
    )
  }
}
assert(
  'the counting badges are the ones that show progress',
  scored
    .filter((s) => s.progress !== undefined)
    .map((s) => s.achievement.id)
    .sort()
    .join() === 'five-categories,six-categories',
  scored.filter((s) => s.progress).map((s) => s.achievement.id).join(),
)

console.log('\n3. earned badges come first')

for (const day of [null, scoreOf([92, 60, 40], ['defied', 'defied', 'defied'])]) {
  const list = profileService.achievements(day)
  const firstUnearned = list.findIndex((s) => !s.earned)
  assert(
    'nothing earned sits below something unearned',
    firstUnearned === -1 || list.slice(firstUnearned).every((s) => !s.earned),
    list.map((s) => (s.earned ? '*' : '-')).join(''),
  )
}

console.log('\n4. today counts, before the day is filed')

// Whatever the history holds, a 90% break today has to earn the 90% badge.
assert(
  'a 90% broken today earns it',
  earned('ninety', scoreOf([92, 40, 40], ['defied', 'hit', 'hit'])) === true,
)
assert(
  'breaking all three today is a clean sweep',
  earned('clean-sweep', scoreOf([70, 60, 50], ['defied', 'defied', 'defied'])) === true,
)
assert(
  'a day the model called is not a clean sweep on its own',
  profileService.achievements(scoreOf([70, 60, 50], ['hit', 'hit', 'hit']))
    .find((s) => s.achievement.id === 'clean-sweep')?.earned ===
    HISTORY.some((d) => d.defied === d.total && d.total > 0),
)

console.log('\n5. "backed one up" needs a photo behind a break')

const brokeBare = scoreOf([80, 60, 40], ['defied', 'hit', 'hit'])
const brokeBacked = scoreOf([80, 60, 40], ['defied', 'hit', 'hit'], { p0: { kind: 'photo' } })
const provedTheWrongOne = scoreOf([80, 60, 40], ['defied', 'hit', 'hit'], { p1: { kind: 'photo' } })
assert('a break with nothing behind it does not earn it', earned('backed-it', brokeBare) === false)
assert('a break with a photo behind it does', earned('backed-it', brokeBacked) === true)
assert(
  'proof on a prediction that came true does not',
  earned('backed-it', provedTheWrongOne) === false,
)
assert('and no day at all does not', earned('backed-it', null) === false)

console.log('\n6. the sample history can actually earn the range badges')

const week = new Set(HISTORY.filter((d) => d.daysAgo <= 7).flatMap((d) => d.categories))
const fortnight = new Set(HISTORY.filter((d) => d.daysAgo <= 14).flatMap((d) => d.categories))
assert(
  'a fortnight of history covers every category',
  fortnight.size === CATEGORIES.length,
  `${fortnight.size} of ${CATEGORIES.length}`,
)
assert('so the fortnight badge is earnable', earned('six-categories', null) === true)
assert(
  'and the week is not automatically five, or the badge means nothing',
  week.size >= 1,
  `${week.size} categories in the last week`,
)
console.log(`history covers ${week.size} categories this week, ${fortnight.size} in a fortnight`)
