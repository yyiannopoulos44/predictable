import { createContext } from 'react'
import type { PointsWeek } from '../services/points'
import type { ReportState } from './reportState'
import type {
  Answers,
  Bet,
  BetWeek,
  BetRefusal,
  DayOffRefusal,
  BetResult,
  BetSide,
  ColdStart,
  BoardRow,
  Lifetime,
  CrewChallenge,
  PhotoVerdict,
  PlacedBet,
  Category,
  CheckIn,
  Identity,
  DayScore,
  FollowUpLog,
  Prediction,
  Proof,
  ProofLog,
  Quest,
  QuestProof,
  ReportCard,
  QuestFeedback,
  QuestProofLog,
  RankedQuest,
  SelfGuess,
  Streak,
  WildCard,
  WildCardToken,
  UserProfile,
  Verdict,
} from '../services'

export type AppStateValue = {
  /** Null until the user signs up. Lives in this browser only. */
  profile: UserProfile | null
  /** True once identity and the lifestyle answers are both in. */
  profileComplete: boolean
  saveIdentity: (identity: Identity) => void
  saveAnswers: (answers: Answers) => void
  /** The onboarding swipes. An empty object records that the step was seen. */
  saveColdStart: (swipes: ColdStart) => void
  /** The user's own guess, taken before the model shows a single number. */
  saveGuess: (guess: SelfGuess) => void
  /** Wipes the profile and the day, back to a first run. */
  resetProfile: () => void

  /** The day the app is showing. Fixed for the session. */
  today: Date
  predictions: Prediction[]
  /** What the user has marked so far. Empty until they check in. */
  checkIn: CheckIn
  setVerdict: (predictionId: string, verdict: Verdict) => void
  /** True once every prediction has a verdict. */
  checkInComplete: boolean
  /** What the user said at check-in to a prediction's follow-up question. */
  followUps: FollowUpLog
  setFollowUp: (predictionId: string, value: string) => void
  /**
   * The lines the follow-up answers earned, for the Quests screen to say out
   * loud that the order moved. Empty until something has been answered.
   */
  questNudges: string[]
  /** Optional backing for a broken prediction, by prediction id. */
  proof: ProofLog
  setProof: (predictionId: string, proof: Proof | null) => void
  /** The verdict on the day, available once the check-in is complete. */
  score: DayScore | null
  /** Clears the check-in so the flow can be run again. */
  resetCheckIn: () => void

  /** Where today's report has got to. 'filed' means it is already up. */
  reportState: ReportState
  /** Files the day. Does nothing once today's is already up. */
  submitReport: () => void
  /** Today's report as something worth posting, once it has been filed. */
  reportCard: ReportCard | null
  /**
   * The last seven days as one card. Null until a day inside them is filed,
   * and built only from the days that were.
   */
  weekCard: ReportCard | null
  /** How many days have been filed in total. Never the contents. */
  reportDays: number
  /**
   * Days in a row. Derived from the filed days on every read, so it cannot
   * drift away from them.
   */
  streak: Streak
  /**
   * This week's challenge, or null when the profile rules out everything
   * hard enough to be worth one.
   */
  wildCard: WildCard | null
  /** The photo that earned this week's card, while the page is open. */
  wildCardProof: QuestProof | undefined
  /** This week's token, once the challenge is finished. */
  wildCardEarned: WildCardToken | undefined
  /** The whole ledger, earned and spent. The one thing read back. */
  wildCardTokens: WildCardToken[]
  /** How many are in hand, earned and unspent. */
  wildCardsHeld: number
  /** Whether today was bought with one: no quests, and the run holds. */
  dayOff: boolean
  /** Finishes this week's challenge with a photo, which earns the token. */
  takeWildCard: (file: File) => void
  /** Spends one on today. There is no taking it back. */
  spendWildCard: () => void
  /**
   * Why today cannot be bought off, or null when it can. In words rather
   * than as a dead button, the way a bet's refusal is.
   */
  dayOffRefusal: DayOffRefusal | null

  /**
   * Everything the recommender would offer, ranked. The day draws from it;
   * the screens that ask "what would break this prediction" read it whole.
   */
  quests: RankedQuest[]
  /**
   * The day's quests: the ones that count, worth ten between them. Two to
   * five of them, depending on what the day's places are worth.
   */
  dayQuests: RankedQuest[]
  /** What today has paid so far, and what it is worth in full. */
  dayPoints: number
  dayWorth: number
  /** Monday to today: what each day paid, and the week's running total. */
  pointsWeek: PointsWeek
  /** For each of today's predictions, the quest best aimed at breaking it. */
  breakers: Record<string, RankedQuest>
  /**
   * One thing a week put to the whole crew, chosen by reading where they all
   * stand. Null on a day off, and when there is no crew.
   */
  /** The crew ranked, least predictable first. The user is in it. */
  board: BoardRow[]
  /**
   * How predictable the model has found this user over every day they have
   * filed, and how many days that is. No window on it, unlike the week on
   * You: this is the one figure that still has something to say in March.
   */
  lifetime: Lifetime
  /**
   * Today's bet, two or three days a week. Null on a day off, on the days
   * that carry none, and when there is no crew to bet about.
   */
  bet: Bet | null
  /** The user's own bet on it, if they took it. One per bet. */
  myBet: PlacedBet | undefined
  /** What their bet came to, once the day has answered. */
  myBetResult: BetResult | undefined
  /** The balance and its workings, derived from the bets and the filed days. */
  betWeek: BetWeek
  /** Why they cannot bet, or null when they can. Printed, never implied. */
  betRefusal: BetRefusal | null
  /** The clock the bet is read against, the sample skip included. */
  betClock: Date
  /** How far that clock has been nudged, in minutes. The card says so. */
  betClockSkipped: number
  /** Takes it. The stake goes the moment this is called. */
  placeBet: (side: BetSide) => void
  /** Sample data: forward to the bet landing, or to its result. */
  skipToNext: () => void
  crewChallenge: CrewChallenge | null
  /** Whether the user finished it inside its own week, not just today. */
  crewChallengeDone: boolean
  /** Takes it on with a photo. Finishes it as the quest it is. */
  takeCrewChallenge: (file: File) => void
  /** Quests finished today — resting from the list, but still on screen. */
  doneToday: Quest[]
  /** Which finished quests the user has chosen to show the crew. */
  sharedQuests: Record<string, boolean>
  toggleQuestShare: (questId: string) => void
  /**
   * The photo behind each proved quest, for this page view only. Nothing
   * here survives a reload, and nothing is written anywhere.
   */
  questProof: QuestProofLog
  /**
   * The last verdict on each quest's photo, refusals included. A refusal the
   * user cannot read is worse than none: they would tap the camera again and
   * watch nothing happen.
   */
  questReview: Record<string, PhotoVerdict>
  /** Quests whose photo is with the reviewer. The real one is a network call. */
  reviewing: Record<string, boolean>
  /**
   * Offers a photo as proof. It is reviewed first, and the quest is finished
   * only if it is accepted — nothing here is done on the user's word.
   */
  proveQuest: (questId: string, file: File) => void
  unproveQuest: (questId: string) => void
  /** Whether a finished quest is shared without being asked. */
  shareByDefault: boolean
  /** Whether the crew see the user's days in a row. Off until turned on. */
  shareStreak: boolean
  setShareStreak: (value: boolean) => void
  setShareByDefault: (value: boolean) => void
  /** Category affinity as it stands now, strongest first. */
  taste: { category: Category; value: number }[]
  /** Every reaction so far, so each card can show its own state. */
  questFeedback: Record<string, QuestFeedback>
  reactToQuest: (questId: string, feedback: QuestFeedback) => void
  /** Set when the last reaction changed the day, for the note on screen. */
  lastReaction: {
    questId: string
    /** Carried along, because a removed quest is no longer in the list. */
    title: string
    feedback: QuestFeedback
    /** Whether it is still one of today's, or the reaction took it off. */
    stillOn: boolean
    /** What took its place, so the day still adds up to ten. */
    replacedBy: string | null
    /** What that one is worth, which is what the one it replaced was worth. */
    worth: number | null
  } | null
}

export const AppStateContext = createContext<AppStateValue | null>(null)
