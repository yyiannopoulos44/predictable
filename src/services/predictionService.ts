import {
  PREDICTION_SEEDS,
  type CheckIn,
  type Prediction,
  type PredictionSeed,
  type ProofLog,
  type Signal,
  type UserProfile,
} from '../data'
import { personalSeedsFor } from './personalPredictions'
import { fitsProfile, multi } from './profileBuilder'
import { dayKey, makeRandom, shuffle } from './random'
import type { PredictionEngine, ScoredPrediction } from './types'

const PER_DAY = 3

const DAY_MS = 24 * 60 * 60 * 1000

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/**
 * How long what the user told us about yesterday goes first. Long enough to
 * carry the first evenings, short enough that a week-old lunch stops being
 * presented as news.
 */
const PERSONAL_FRESH_DAYS = 3

/**
 * What backing a break up is worth: half as much again. Enough to be worth
 * the trouble, not so much that an unproven break stops counting.
 */
const PROOF_MULTIPLIER = 1.5

/**
 * Habits the user said they want to break. The model reads that as "you do
 * this a lot", so it predicts it harder and says where that came from.
 */
function targetedCategories(profile: UserProfile | null): Set<string> {
  return new Set(profile ? multi(profile, 'breakHabits') : [])
}

/** Adds the "you told us" line and renormalises, since weights sum to 1. */
function withProfileSignal(signals: Signal[]): Signal[] {
  const own: Signal = {
    label: 'From your answers',
    detail: 'You said this is one of the habits you want to break',
    weight: 0.2,
  }
  return [...signals.map((s) => ({ ...s, weight: s.weight * 0.8 })), own]
}

/** Confidence wobbles a little day to day, as a real estimate would. */
function confidenceFor(seed: PredictionSeed, rand: () => number): number {
  const jitter = Math.round((rand() - 0.5) * 8)
  return Math.min(97, Math.max(52, seed.baseConfidence + jitter))
}

function toPrediction(
  seed: PredictionSeed,
  rand: () => number,
  targeted: Set<string>,
): Prediction {
  const { baseConfidence: _b, weekdays: _w, requires: _r, ...rest } = seed
  const isTargeted = targeted.has(seed.category)
  return {
    ...rest,
    signals: isTargeted ? withProfileSignal(seed.signals) : seed.signals,
    confidence: Math.min(
      97,
      confidenceFor(seed, rand) + (isTargeted ? 6 : 0),
    ),
  }
}

/**
 * Picks three, preferring one per category so the day does not read as three
 * variations on the same habit.
 */
function pickDiverse(pool: PredictionSeed[], count: number): PredictionSeed[] {
  const chosen: PredictionSeed[] = []
  const used = new Set<string>()

  for (const seed of pool) {
    if (chosen.length === count) break
    if (used.has(seed.category)) continue
    chosen.push(seed)
    used.add(seed.category)
  }
  // Not enough distinct categories: fill from whatever is left.
  for (const seed of pool) {
    if (chosen.length === count) break
    if (!chosen.includes(seed)) chosen.push(seed)
  }
  return chosen
}

const BANDS: { min: number; verdict: string; blurb: string }[] = [
  {
    min: 85,
    verdict: 'Textbook.',
    blurb: 'The model barely had to think about today.',
  },
  {
    min: 68,
    verdict: 'Mostly you.',
    blurb: 'A few surprises, nothing it had not seen before.',
  },
  {
    min: 48,
    verdict: 'Half a stranger.',
    blurb: 'You went off script often enough to matter.',
  },
  {
    min: 28,
    verdict: 'Hard to call.',
    blurb: 'Most of what it was sure about did not happen.',
  },
  {
    min: 0,
    verdict: 'Unrecognisable.',
    blurb: 'It got today almost completely wrong. Enjoy that.',
  },
]

const bandFor = (predictability: number) =>
  BANDS.find((b) => predictability >= b.min) ?? BANDS[BANDS.length - 1]

/**
 * The word for a number, wherever one is needed. A week's average is read
 * on the same scale as a day's, so the two cards say "Hard to call." about
 * the same thing and a user can compare them without being told how.
 */
export const verdictFor = (predictability: number) =>
  bandFor(predictability).verdict

export const predictionEngine: PredictionEngine = {
  predictionsFor(date, profile) {
    const rand = makeRandom(dayKey(date))
    const weekday = date.getDay()
    const onDay = (s: PredictionSeed) =>
      s.weekdays.length === 0 || s.weekdays.includes(weekday)

    const eligible = PREDICTION_SEEDS.filter(
      (s) => onDay(s) && fitsProfile(s.requires, profile),
    )

    // A narrow profile could leave fewer than a day needs. Seeds with no
    // requirement fit anybody, so they are the safety net — without this the
    // Today screen would quietly come up short.
    const universal = PREDICTION_SEEDS.filter(
      (s) => onDay(s) && !s.requires && !eligible.includes(s),
    )

    // What the user told us about yesterday beats anything the pool can say,
    // but only while it is still about yesterday.
    const personal = personalSeedsFor(profile)
    // Counted in calendar days, not elapsed milliseconds. The day being shown
    // is fixed when the app loads, which is before the profile is created, so
    // subtracting the two timestamps makes the first day come out negative.
    const daysIn = profile
      ? Math.round((startOfDay(date) - startOfDay(new Date(profile.createdAt))) / DAY_MS)
      : Infinity
    const fresh = daysIn >= 0 && daysIn < PERSONAL_FRESH_DAYS

    const pool = fresh
      ? [
          ...shuffle(personal, rand),
          ...shuffle(eligible, rand),
          ...shuffle(universal, rand),
        ]
      : [
          ...shuffle([...eligible, ...personal], rand),
          ...shuffle(universal, rand),
        ]

    const targeted = targetedCategories(profile)
    return pickDiverse(pool, PER_DAY).map((s) =>
      toPrediction(s, rand, targeted),
    )
  },

  score(predictions, checkIn: CheckIn, streakBefore, proof: ProofLog = {}) {
    const lines: ScoredPrediction[] = predictions.map((prediction) => {
      const verdict = checkIn[prediction.id] ?? 'hit'
      // Defying something the model was sure about is the bigger upset.
      const surprise =
        verdict === 'defied'
          ? prediction.confidence
          : 100 - prediction.confidence

      const backed = proof[prediction.id]
      // Only a broken prediction scores: the game is about breaking them.
      const points =
        verdict === 'defied'
          ? Math.round(surprise * (backed ? PROOF_MULTIPLIER : 1))
          : 0

      return { prediction, verdict, surprise, proof: backed, points }
    })

    const defied = lines.filter((l) => l.verdict === 'defied').length
    // Weighted by confidence: a hit on a 94% says more than a hit on a 55%.
    const predictability = Math.round(
      lines.reduce(
        (sum, l) =>
          sum +
          (l.verdict === 'hit'
            ? l.prediction.confidence
            : 100 - l.prediction.confidence),
        0,
      ) / Math.max(1, lines.length),
    )

    const band = bandFor(predictability)

    return {
      total: lines.length,
      defied,
      hit: lines.length - defied,
      predictability,
      verdict: band.verdict,
      blurb: band.blurb,
      lines,
      streakAfter: streakBefore + 1,
      points: lines.reduce((sum, l) => sum + l.points, 0),
      pointsWithoutProof: lines.reduce(
        (sum, l) => sum + (l.verdict === 'defied' ? l.surprise : 0),
        0,
      ),
    }
  },
}
