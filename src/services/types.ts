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
  Signal,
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

/* ------------------------------------------------------------------ *
 * The third mocked half: judging a photograph.
 * ------------------------------------------------------------------ */

/**
 * A picture reduced to the few numbers a reviewer can argue from. The
 * browser does the decoding; everything downstream is plain data, so the
 * reviewer can be read, reasoned about and checked on node.
 */
export type PhotoSubmission = {
  /** The file's own name, printed back so the user knows which shot it was. */
  name: string
  width: number
  height: number
  /** When the file itself claims it was made. */
  takenAt: number
  /**
   * The picture as an 8x8 grid of luminance, 0–255, read left to right and
   * top to bottom. Small on purpose: it is enough to tell a blank frame from
   * a full one and one picture from another, and it is not enough to
   * reconstruct anybody's photograph from a check's output.
   */
  grid: number[]
}

/** A photo already accepted today, kept only so a second use is visible. */
export type AcceptedPhoto = {
  questId: string
  /** The quest it was accepted for, for the sentence that refuses the reuse. */
  title: string
  /** Its average hash, as a 64-character string of 0s and 1s. */
  hash: string
}

/** Everything the reviewer needs beyond the picture itself. */
export type ReviewContext = {
  /** What the picture is supposed to be proof of. */
  quest: Quest
  /** The clock, as an argument, like everywhere else in these services. */
  now: Date
  /** What has already been accepted, so the same shot cannot do two jobs. */
  accepted: AcceptedPhoto[]
}

/**
 * How one check came out. `unjudged` is the state that matters: it is for a
 * question this reviewer cannot answer but a better one could, and it is
 * printed rather than hidden. A check nobody can see is the same as a check
 * nobody runs.
 */
export type CheckState = 'passed' | 'failed' | 'unjudged'

export type PhotoCheck = {
  id: string
  /** What was checked, written as a claim: "Taken today". */
  label: string
  state: CheckState
  /** What was actually measured — the number the user can argue with. */
  detail: string
}

export type PhotoVerdict = {
  /** True when nothing failed. An unjudged check never blocks. */
  approved: boolean
  checks: PhotoCheck[]
  /** One line for the card: why it passed, or the first thing that failed. */
  summary: string
  /** The hash, so an accepted photo can be remembered against the next one. */
  hash: string
}

/**
 * The third interface, on the same terms as the other two: swap the
 * implementation and no screen changes. The real one is a vision model
 * asked whether the picture shows the quest; it is a network call, so this
 * is async even though today's answer is immediate.
 *
 * Whatever replaces it must keep two promises the UI is built on. Every
 * verdict carries the checks it was made of, because a refusal the user
 * cannot argue with is the thing this app exists to be suspicious of. And a
 * question the reviewer cannot answer comes back `unjudged` rather than
 * quietly passed: a check that always passes is not a check.
 */
export interface PhotoReviewer {
  review(
    photo: PhotoSubmission,
    context: ReviewContext,
  ): Promise<PhotoVerdict>
}

/* ------------------------------------------------------------------ *
 * The fourth mocked half: reading a friend.
 * ------------------------------------------------------------------ */

/**
 * How likely one of the crew is to finish a given quest today, with the
 * working shown. The bets' odds come straight off `chance`, so this is the
 * one reading in the app the user is asked to put something behind.
 */
export type FriendForecast = {
  memberId: string
  questId: string
  /**
   * 0–1, and never 0 or 1: nothing is certain, and either end would mean
   * odds no bet can be made at. Rounded to the percentage the card prints,
   * because the odds are taken from the number the user can see.
   */
  chance: number
  /** One sentence a first-time user can follow, naming the person. */
  reason: string
  /** What moved it, weighted by how far each thing actually pushed. */
  signals: Signal[]
  /** How many days of theirs the reading is over. */
  daysTracked: number
  /**
   * 0–1: how much of the swing the evidence earned. Below 1 the whole
   * reading is pulled back toward a coin flip, and the card says so.
   */
  trust: number
}

/**
 * The fourth interface, on the same terms as the other three: swap the
 * implementation and no screen changes.
 *
 * Whatever replaces it must keep the promises the odds are built on. The
 * chance stays strictly inside 0 and 1, it comes with a `reason` and
 * weighted `signals` like a prediction does, and it is a function of the
 * person and the quest alone — a forecast that moved between two renders of
 * the same bet would be a bookmaker changing the odds after the bet was
 * placed.
 */
export interface FriendForecaster {
  forecast(member: CrewMember, quest: Quest): FriendForecast
}

/** An achievement with whether it has been earned, and what is missing. */
export type ScoredAchievement = {
  achievement: Achievement
  earned: boolean
  /** Where the user is, when the badge counts towards something. */
  progress?: { have: number; need: number }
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
  score(predictions: Prediction[], checkIn: CheckIn, proof?: ProofLog): DayScore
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
   * Takes a reaction back: the quest returns to the list as though it had
   * never been answered. Needed because a quest is only finished while an
   * approved photo stands behind it, and the photo can be withdrawn.
   */
  undo(state: RecommenderState, questId: string): RecommenderState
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
  /** Identity comes from the live profile; the rest is sample data. */
  summary(profile: UserProfile | null): {
    name: string
    handle: string
    initials: string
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
   * This week against last week. The streak says whether the user turned
   * up; this says whether they changed, which is the more interesting half.
   */
  weeklyComparison(): WeeklyComparison
  /**
   * Mean predictability across the stored history, 0–100, on the same scale
   * as a single day's score so the two can sit side by side.
   */
  averagePredictability(): number
}
