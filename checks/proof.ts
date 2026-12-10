import { checks } from './harness'
import type { CheckIn, Prediction, ProofLog } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'

/**
 * Backing a break up, and what it is allowed to touch.
 *
 * It used to pay: a photo behind a break multiplied the points. Points are
 * the quests' now — ten a day, whatever the day holds — and a prediction
 * pays nothing at all, so what proof is for is the badge and the claim.
 * The rule that survives is the one that mattered: proof cannot move the
 * predictability by a single point, because predictability is about the
 * model being right and not about the user being believed. That was true
 * when proof paid, and it is the only thing holding it up now that it does
 * not.
 */
const { assert } = checks('proof')

const today = new Date(2026, 11, 8)
const live = predictionEngine.predictionsFor(today, null)
assert('the day gives three predictions to score', live.length === 3, `${live.length}`)

/** Three predictions at confidences we choose, so the arithmetic is checkable. */
const at = (confidences: number[]): Prediction[] =>
  confidences.map((confidence, i) => ({ ...live[i % live.length], id: `p${i}`, confidence }))

const verdicts = (ps: Prediction[], which: ('hit' | 'defied')[]): CheckIn =>
  Object.fromEntries(ps.map((p, i) => [p.id, which[i]]))

console.log('\n1. a break is as surprising as the model was sure')

const ps = at([90, 60, 30])
const none = predictionEngine.score(ps, verdicts(ps, ['hit', 'hit', 'hit']))!
assert('a day the model called perfectly surprises nobody', none.lines[0].surprise === 10, `${none.lines[0].surprise}`)
assert('and the one it was least sure of is the least dull', none.lines[2].surprise === 70)

const all = predictionEngine.score(ps, verdicts(ps, ['defied', 'defied', 'defied']))!
assert('breaking a 90% is a 90', all.lines[0].surprise === 90, `${all.lines[0].surprise}`)
assert('breaking a 30% is a 30', all.lines[2].surprise === 30)
assert(
  'a surer prediction is a bigger upset than a coin toss',
  all.lines[0].surprise > all.lines[2].surprise,
  `${all.lines[0].surprise} vs ${all.lines[2].surprise}`,
)

console.log('\n2. proof is recorded where it was offered, and nowhere else')

const backed: ProofLog = { p0: { kind: 'photo' }, p1: { kind: 'note', note: 'kept here' } }
const withProof = predictionEngine.score(ps, verdicts(ps, ['defied', 'hit', 'hit']), backed)!
assert('the line says it was backed up', withProof.lines[0].proof !== undefined)
assert('the kind is carried, for the screen to name', withProof.lines[0].proof?.kind === 'photo')
assert('and an unbacked line does not', withProof.lines[2].proof === undefined)
assert(
  'proof on a prediction that came true is still recorded',
  withProof.lines[1].proof !== undefined,
)

console.log('\n3. proof cannot touch the score the model is judged on')

for (const which of [
  ['hit', 'hit', 'hit'],
  ['defied', 'hit', 'hit'],
  ['defied', 'defied', 'hit'],
  ['defied', 'defied', 'defied'],
] as ('hit' | 'defied')[][]) {
  const bare = predictionEngine.score(ps, verdicts(ps, which))!
  const shown = predictionEngine.score(ps, verdicts(ps, which), backed)!
  assert(
    `${which.join('/')}: predictability is the same with and without proof`,
    bare.predictability === shown.predictability,
    `${bare.predictability} vs ${shown.predictability}`,
  )
  assert(`${which.join('/')}: so is the verdict`, bare.verdict === shown.verdict)
  assert(
    `${which.join('/')}: and the count of breaks`,
    bare.defied === shown.defied && bare.hit === shown.hit,
  )
  assert(
    `${which.join('/')}: and every line's surprise`,
    bare.lines.every((line, i) => line.surprise === shown.lines[i].surprise),
  )
}

console.log('\n4. the weighting is the point: a break on a 94 beats one on a 55')

const sure = at([94, 94, 94])
const coin = at([55, 55, 55])
const sureBroken = predictionEngine.score(sure, verdicts(sure, ['defied', 'hit', 'hit']))!
const coinBroken = predictionEngine.score(coin, verdicts(coin, ['defied', 'hit', 'hit']))!
assert(
  'breaking a sure thing is the bigger upset',
  sureBroken.lines[0].surprise > coinBroken.lines[0].surprise,
  `${sureBroken.lines[0].surprise} vs ${coinBroken.lines[0].surprise}`,
)
// And the line itself counts for less towards the day: the broken 94 adds
// 6 to the average, the broken 55 adds 45. The day as a whole still reads
// more predictable, because the other two 94s were called right — which is
// the arithmetic working, not a bug in it.
assert(
  'and that break counts for less towards the day',
  100 - sureBroken.lines[0].surprise < 100 - coinBroken.lines[0].surprise,
  `${100 - sureBroken.lines[0].surprise} vs ${100 - coinBroken.lines[0].surprise}`,
)
assert(
  'while two calls it got right still read as predictable',
  sureBroken.predictability > coinBroken.predictability,
  `${sureBroken.predictability} vs ${coinBroken.predictability}`,
)

console.log('\n5. predictability is the average of what the day did not surprise')

for (const which of [
  ['hit', 'hit', 'hit'],
  ['defied', 'hit', 'defied'],
  ['defied', 'defied', 'defied'],
] as ('hit' | 'defied')[][]) {
  const day = predictionEngine.score(ps, verdicts(ps, which))!
  const mean = Math.round(
    day.lines.reduce((sum, line) => sum + (100 - line.surprise), 0) / day.lines.length,
  )
  assert(
    `${which.join('/')}: the two halves of the screen agree`,
    day.predictability === mean,
    `${day.predictability} vs ${mean}`,
  )
}
