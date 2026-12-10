/**
 * The only thing screens import. Each service is an object behind an
 * interface, so dropping in a real model is a one-line change here.
 */
/* The domain types travel with the services: screens import everything from
   here, and never reach into `src/data` themselves. */
export {
  ALL_QUESTIONS,
  CATEGORIES,
  CATEGORY_LABELS,
  QUESTION_STEPS,
  SAMPLE_DATA_NOTICE,
} from '../data'
export type {
  Achievement,
  Answers,
  Category,
  ColdStart,
  CheckIn,
  CrewMember,
  DailyReport,
  DayRecord,
  FollowUp,
  FollowUpLog,
  FollowUpOption,
  Gender,
  Identity,
  Insight,
  Prediction,
  Proof,
  ProofKind,
  PlacedBet,
  ProofLog,
  QuestProof,
  QuestProofLog,
  ProfileSettings,
  Question,
  ReportedPrediction,
  ReportedQuest,
  QuestionOption,
  QuestionStep,
  Quest,
  QuestFeedback,
  SelfGuess,
  WildCardToken,
  Signal,
  TasteProfile,
  UserProfile,
  Verdict,
} from '../data'

export type {
  AcceptedPhoto,
  CheckState,
  DayScore,
  FriendForecast,
  FriendForecaster,
  PhotoCheck,
  PhotoReviewer,
  PhotoSubmission,
  PhotoVerdict,
  PredictionEngine,
  ReviewContext,
  ProfileService,
  QuestRecommender,
  RankContext,
  RankedQuest,
  RecommenderState,
  ScoredAchievement,
  ScoredPrediction,
  WeeklyComparison,
} from './types'

export { makeRandom } from './random'
export { coldStartDeck, summariseColdStart } from './coldStart'
export { collectReport, dayStamp, reportCard, weekCard } from './reportService'
export { shareStory, storyImage } from './storyImage'
export { STORY, dayRange, longDay, longWeekday, shortWeekday } from './story'
export type { ShareResult } from './storyImage'
export type { Highlight, ReportCard, ReportInput, StoryBar } from './reportService'
export { understandingsFor, UNDERSTANDING_COUNT } from './understanding'
export type { Understanding } from './understanding'
export type { ColdStartSummary } from './coldStart'
export { predictionEngine, verdictFor } from './predictionService'
export { personalSeedsFor } from './personalPredictions'
export {
  learnedFrom,
  likedReturnDay,
  questById,
  questForPrediction,
  questRecommender,
  questsDoneOn,
  tasteBreakdown,
} from './recommenderService'
export {
  canFill,
  dayShapes,
  questsForDay,
  selectionState,
  worthOf,
  DAY_WORTH,
  MAX_WORTH,
  MIN_WORTH,
} from './dayQuests'
export {
  pointsIn,
  pointsSoFar,
  weekPointsFrom,
  worthIn,
} from './points'
export type { PointsDay, PointsWeek } from './points'
export { profileService } from './profileService'
export { readPhoto } from './photoFile'
export {
  averageHash,
  hashDistance,
  photoReviewer,
  repeatOf,
  spread,
  GRID_SIDE,
} from './photoReview'
export { friendForecaster } from './friendForecast'
export {
  betDaysIn,
  betFor,
  betWeekFrom,
  closesAtOn,
  hasResolved,
  isUnsure,
  outcomeFor,
  placedFrom,
  refusalFor,
  resolvesAtOn,
  resultOf,
  sentAtOn,
  UNSURE_FROM,
  UNSURE_TO,
} from './bets'
export type {
  Bet,
  BetRefusal,
  BetResult,
  BetSide,
  BetState,
  BetWeek,
  SettledBet,
} from './bets'
export { accountedFor, streakFrom } from './streak'
export { leaderboard } from './leaderboard'
export type { BoardRow, BoardSelf } from './leaderboard'
export { lifetimeFrom, myPredictability } from './lifetime'
export type { Lifetime } from './lifetime'
export { crewDayQuests, crewDidOn, crewPointsOn, crewWeek } from './crewWeek'
export type { CrewDay, CrewWeek } from './crewWeek'
export { challengeDone, crewChallengeFor, nameList } from './crewChallenge'
export type { CrewChallenge, CrewReading } from './crewChallenge'
export {
  dayOffRefusalFor,
  daysOff,
  earnedIn,
  isDayOff,
  unspent,
  weekStart,
  wildCardFor,
} from './wildCard'
export type { DayOffRefusal, WildCard } from './wildCard'
export type { Streak } from './streak'
export {
  answerSummary,
  deriveTagAffinity,
  deriveTaste,
  fitsProfile,
  handleFor,
  initialsFor,
  isQuestionVisible,
  pruneHiddenAnswers,
  sharesByDefault,
  sharesStreak,
  toggleMultiAnswer,
  multi,
  single,
} from './profileBuilder'
