import type {
  Achievement,
  Category,
  CheckIn,
  CrewMember,
  Proof,
  ProofLog,
  DayRecord,
  Insight,
  Prediction,
  Quest,
  QuestFeedback,
  TasteProfile,
  UserProfile,
  Verdict,
} from '../data'

/** One prediction, judged. */
export type ScoredPrediction = {
  prediction: Prediction
  verdict: Verdict
  /** How surprising the outcome was, 0–100. Defying a 94% is a 94. */
  surprise: number
  /** What the user offered to back it up, if anything. */
  proof?: Proof
  /** Points earned. Only a broken prediction scores, and proof pays more. */
  points: number
}

/** The verdict on a finished day. */
export type DayScore = {
  total: number
  defied: number
  hit: number
  /**
   * 0–100. Weighted by confidence, so defying something the model was sure
   * about counts for more than defying a coin flip.
   */
  predictability: number
  /** Headline for the results screen. */
  verdict: string
  /** One supporting sentence. */
  blurb: string
  lines: ScoredPrediction[]
  streakAfter: number
  /** Points for the day: the sum of the lines. */
  points: number
  /** What the day would have scored with nothing backed up. */
  pointsWithoutProof: number
}

/**
 * Everything the recommender personalises against. Held by the app and passed
 * back in, so the service itself stays stateless and swappable.
 */
export type RecommenderState = {
  taste: TasteProfile
  tagAffinity: Record<string, number>
  /** The last reaction per quest, if any. */
  feedback: Record<string, QuestFeedback>
  /** When each quest was last marked done, epoch ms. Drives the cooldown. */
  doneAt: Record<string, number>
  /**
   * When each quest was liked, epoch ms. The quest then disappears and comes
   * back on a day worked out from this — never tomorrow.
   */
  likedAt: Record<string, number>
}

export type RankedQuest = {
  quest: Quest
  /** 0–1. */
  score: number
  /** Why it sits where it sits, in words the user can read. */
  why: string
  /**
   * The prediction from today this quest would break, if any. Present so the
   * screens can show the pair without working it out themselves.
   */
  breaksToday?: Prediction
  /** How many crew with a routine like the user's got on with this. */
  likedByPeers?: number
}

/** This week against last, which is the comparison that means something. */
export type WeeklyComparison = {
  /** Mean predictability over the last seven days, 0–100. */
  thisWeek: number
  /** The seven before that. */
  lastWeek: number
  /** Positive means more predictable than last week. */
  change: number
  /** Categories guessed about this week that last week did not touch. */
  newCategories: Category[]
}

/** An achievement with whether it has been earned, and what is missing. */
export type ScoredAchievement = {
  achievement: Achievement
  earned: boolean
  /** Where the user is, when the badge counts towards something. */
  progress?: { have: number; need: number }
}

/** One quest a crew member would come along for. At most one a day. */
export type PairedQuest = {
  quest: Quest
  friend: CrewMember
}

/**
 * Everything `rank` needs beyond the stored state. Passed in explicitly on
 * every call, so the recommender keeps holding nothing of its own.
 */
export type RankContext = {
  /** The day being ranked for; drives the cooldown on finished quests. */
  today: Date
  /** Today's predictions, so a quest that breaks one of them rises. */
  predictions: Prediction[]
  /**
   * The crew, read only for what they got on with. Never for scores. Optional
   * because the peer line is additive: without it the ranking is the same
   * list with one fewer thing to say.
   */
  crew?: CrewMember[]
  /**
   * The live profile, read for what is possible rather than for taste: taste
   * is already derived into `RecommenderState`. Optional, and when it is
   * missing nothing is filtered out.
   */
  profile?: UserProfile | null
}

/**
 * Swap the implementation and the screens do not change. A real model has to
 * produce `Prediction`s with a `reason` and weighted `signals`; the UI is
 * built on the promise that the "why" is always there.
 */
export interface PredictionEngine {
  /**
   * The three predictions for that calendar day. Stable for a given date and
   * profile. A null profile falls back to the whole pool.
   */
  predictionsFor(date: Date, profile: UserProfile | null): Prediction[]
  /** Judge a finished check-in. Proof is optional and only ever adds. */
  score(
    predictions: Prediction[],
    checkIn: CheckIn,
    streakBefore: number,
    proof?: ProofLog,
  ): DayScore
}

/** Same contract for the recommender half of the assignment. */
export interface QuestRecommender {
  /** The starting profile: the user's own answers, before any feedback. */
  initialState(profile: UserProfile | null): RecommenderState
  /**
   * Best first, and already filtered: anything the user asked fewer of is
   * gone, and anything done in the last week is resting.
   */
  rank(state: RecommenderState, context: RankContext): RankedQuest[]
  /**
   * One of today's quests a crew member has already got on with, so it can be
   * offered as something to do together. Fixed for the day, and null when
   * nothing near the top of the list matches anybody.
   */
  pairFor(ranked: RankedQuest[], context: RankContext): PairedQuest | null
  /**
   * Raises a set of quest tags directly, for an answer that is about the day
   * rather than about any one quest — what got in the way of the gym, say.
   * Returns a new state, like everything else here.
   */
  liftTags(
    state: RecommenderState,
    tags: string[],
    by?: number,
  ): RecommenderState
  /**
   * Returns a new state; never mutates the one passed in. `at` is the clock,
   * passed in rather than read, so a cooldown can be tested.
   */
  applyFeedback(
    state: RecommenderState,
    questId: string,
    feedback: QuestFeedback,
    at?: number,
  ): RecommenderState
}

/** Read-only views the Crew and You screens need. */
export interface ProfileService {
  /** Identity comes from the live profile; the streak history is sample data. */
  summary(profile: UserProfile | null): {
    name: string
    handle: string
    initials: string
    streak: number
    bestStreak: number
    defyRate: number
    daysTracked: number
  }
  /**
   * Newest first, with the offsets resolved against today and each day
   * rescored on the same 0–100 scale a live day uses.
   */
  history(): (DayRecord & {
    date: Date
    label: string
    predictability: number
  })[]
  /** Only the patterns that apply to this profile. */
  insights(profile: UserProfile | null): Insight[]
  crew(): CrewMember[]
  /**
   * Each crew member with the quests they chose to show, resolved. Nothing is
   * ranked and nothing is counted: the screen is about what people shared.
   */
  crewShares(): { member: CrewMember; quests: Quest[] }[]
  /**
   * Which badges are earned, given the stored history and today's score.
   * Today counts: a break earns its badge before the day is filed away.
   */
  achievements(today: DayScore | null): ScoredAchievement[]
  /**
   * This week against last week. Replaces the streak: whether the user turned
   * up is not the interesting question — whether they changed is.
   */
  weeklyComparison(): WeeklyComparison
  /**
   * Mean predictability across the stored history, 0–100, on the same scale
   * as a single day's score so the two can sit side by side.
   */
  averagePredictability(): number
}
