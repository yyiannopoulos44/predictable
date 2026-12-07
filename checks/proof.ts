import { checks } from './harness'
import type { CheckIn, Prediction, ProofLog } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'

/**
 * Points, and what backing a break up is worth. The rule the whole screen
 * rests on is that proof pays and proof never flatters: it multiplies the
 * points and it cannot move the predictability by a single point, because
 * predictability is about the model being right, not about the user being
 * believed.
 */
const { assert } = checks('proof')

/** The service's own multiplier for a backed-up break. */
const PROOF_MULTIPLIER = 1.5

const today = new Date(2026, 11, 8)
const live = predictionEngine.predictionsFor(today, null)
assert('the day gives three predictions to score', live.length === 3, `${live.length}`)

/** Three predictions at confidences we choose, so the arithmetic is checkable. */
const at = (confidences: number[]): Prediction[] =>
  confidences.map((confidence, i) => ({ ...live[i % live.length], id: `p${i}`, confidence }))

const verdicts = (ps: Prediction[], which: ('hit' | 'defied')[]): CheckIn =>
  Object.fromEntries(ps.map((p, i) => [p.id, which[i]]))

console.log('\n1. only a break scores, and it scores what the model was sure of')

const ps = at([90, 60, 30])
const none = predictionEngine.score(ps, verdicts(ps, ['hit', 'hit', 'hit']), 0)!
assert('a day the model called perfectly scores nothing', none.points === 0, `${none.points}`)
assert('and every line is worth nothing', none.lines.every((l) => l.points === 0))

const one = predictionEngine.score(ps, verdicts(ps, ['defied', 'hit', 'hit']), 0)!
assert('breaking a 90% is worth 90', one.points === 90, `${one.points}`)

const all = predictionEngine.score(ps, verdicts(ps, ['defied', 'defied', 'defied']), 0)!
assert('breaking all three pays each one', all.points === 90 + 60 + 30, `${all.points}`)
assert(
  'a surer prediction is worth more than a coin toss',
  all.lines[0].points > all.lines[2].points,
  `${all.lines[0].points} vs ${all.lines[2].points}`,
)

console.log('\n2. proof is worth half as much again, and only on a break')

const backed: ProofLog = { p0: { kind: 'photo' }, p1: { kind: 'note', note: 'kept here' } }
const withProof = predictionEngine.score(ps, verdicts(ps, ['defied', 'hit', 'hit']), 0, backed)!
assert(
  'a backed-up break pays the multiplier',
  withProof.points === Math.round(90 * PROOF_MULTIPLIER),
  `${withProof.points}`,
)
assert(
  'proof on a prediction that came true pays nothing',
  withProof.lines[1].points === 0,
  `${withProof.lines[1].points}`,
)
assert('the line says it was backed up', withProof.lines[0].proof !== undefined)
assert('and an unbacked line does not', withProof.lines[2].proof === undefined)

const bothBacked = predictionEngine.score(ps, verdicts(ps, ['defied', 'defied', 'hit']), 0, backed)!
assert(
  'two backed breaks each pay the multiplier',
  bothBacked.points === Math.round(90 * PROOF_MULTIPLIER) + Math.round(60 * PROOF_MULTIPLIER),
  `${bothBacked.points}`,
)

console.log('\n3. the day says what it would have scored without the photos')

assert(
  'pointsWithoutProof counts the breaks at face value',
  bothBacked.pointsWithoutProof === 90 + 60,
  `${bothBacked.pointsWithoutProof}`,
)
assert(
  'and is below the real total once something is backed up',
  bothBacked.pointsWithoutProof < bothBacked.points,
)
assert(
  'with nothing backed up the two agree',
  all.points === all.pointsWithoutProof,
  `${all.points} vs ${all.pointsWithoutProof}`,
)

console.log('\n4. proof cannot touch the score the model is judged on')

for (const which of [
  ['hit', 'hit', 'hit'],
  ['defied', 'hit', 'hit'],
  ['defied', 'defied', 'hit'],
  ['defied', 'defied', 'defied'],
] as ('hit' | 'defied')[][]) {
  const bare = predictionEngine.score(ps, verdicts(ps, which), 0)!
  const shown = predictionEngine.score(ps, verdicts(ps, which), 0, backed)!
  assert(
    `${which.join('/')}: predictability is the same with and without proof`,
    bare.predictability === shown.predictability,
    `${bare.predictability} vs ${shown.predictability}`,
  )
  assert(
    `${which.join('/')}: so is the verdict`,
    bare.verdict === shown.verdict,
  )
  assert(
    `${which.join('/')}: and the count of breaks`,
    bare.defied === shown.defied && bare.hit === shown.hit,
  )
}

console.log('\n5. the weighting is the point: a break on a 94 beats one on a 55')

const sure = at([94, 94, 94])
const coin = at([55, 55, 55])
const sureBroken = predictionEngine.score(sure, verdicts(sure, ['defied', 'hit', 'hit']), 0)!
const coinBroken = predictionEngine.score(coin, verdicts(coin, ['defied', 'hit', 'hit']), 0)!
assert(
  'breaking a sure thing pays more',
  sureBroken.points > coinBroken.points,
  `${sureBroken.points} vs ${coinBroken.points}`,
)
assert(
  'and a day of met certainties reads as more predictable',
  predictionEngine.score(sure, verdicts(sure, ['hit', 'hit', 'hit']), 0)!.predictability >
    predictionEngine.score(coin, verdicts(coin, ['hit', 'hit', 'hit']), 0)!.predictability,
)
