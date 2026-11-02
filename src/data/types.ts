/**
 * The domain the whole app is written against. Services return these shapes,
 * screens render them, and a real model would have to produce them too.
 */

/** The six slices of a day the model reasons about. */
export type Category =
  | 'sleep'
  | 'study'
  | 'social'
  | 'food'
  | 'movement'
  | 'screen'

export const CATEGORIES: Category[] = [
  'sleep',
  'study',
  'social',
  'food',
  'movement',
  'screen',
]

export const CATEGORY_LABELS: Record<Category, string> = {
  sleep: 'Sleep',
  study: 'Study',
  social: 'Social',
  food: 'Food',
  movement: 'Movement',
  screen: 'Screen',
}

/** A single piece of evidence behind a prediction. */
export type Signal = {
  /** The window the evidence covers, e.g. "Last 14 Tuesdays". */
  label: string
  /** What was observed in that window. */
  detail: string
  /** How hard this pushed the confidence, 0–1. */
  weight: number
}

/**
 * A candidate prediction. The pool holds more than a day needs; the prediction
 * service picks three and fixes the confidence for that date.
 */
export type PredictionSeed = {
  id: string
  category: Category
  /** Second person, about today. */
  statement: string
  /** The confidence the model lands on in a typical week, 0–100. */
  baseConfidence: number
  /** One sentence a first-time user can follow. */
  reason: string
  signals: Signal[]
  /** What counts as proving it wrong. */
  defyHint: string
  /** Days this is plausible on. Empty means any day. 0 = Sunday. */
  weekdays: number[]
}

/** A prediction as issued for a given day. */
export type Prediction = Omit<PredictionSeed, 'baseConfidence' | 'weekdays'> & {
  confidence: number
}

/** What the user said happened. */
export type Verdict = 'hit' | 'defied'

export type CheckIn = Record<string, Verdict>

/** A side quest the recommender can surface. */
export type Quest = {
  id: string
  title: string
  blurb: string
  category: Category
  /** Rough minutes it costs. */
  effort: number
  /** How far it breaks the routine, 1–3. */
  disruption: number
  tags: string[]
  /** Appeal before anything personal is known, 0–1. */
  baseAppeal: number
}

/** How the user has reacted to a quest. Drives the reordering. */
export type QuestFeedback = 'more' | 'less' | 'done' | 'skipped'

/** Affinity per category, 0–1. */
export type TasteProfile = Record<Category, number>

export type User = {
  name: string
  handle: string
  joinedDaysAgo: number
  /** Consecutive days checked in. */
  streak: number
  bestStreak: number
  /** Share of all predictions defied so far, 0–1. */
  defyRate: number
  taste: TasteProfile
  /** Affinity per quest tag, 0–1. Starts neutral at 0.5. */
  tagAffinity: Record<string, number>
}

export type CrewMember = {
  id: string
  name: string
  initials: string
  /** Of today's three. `null` while they have not checked in. */
  defiedToday: number | null
  streak: number
  /** A line of flavour under the name. */
  status: string
}

/**
 * One finished day. Stored as an offset rather than a date so the sample data
 * never goes stale.
 */
export type DayRecord = {
  daysAgo: number
  defied: number
  total: number
  /** The model's mean confidence that day, 0–100. */
  avgConfidence: number
}

/** A pattern the model believes it has found. Shown on the You screen. */
export type Insight = {
  id: string
  category: Category
  label: string
  detail: string
  /** How settled the pattern is, 0–1. */
  strength: number
}
