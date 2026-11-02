/**
 * The only thing screens import. Each service is an object behind an
 * interface, so dropping in a real model is a one-line change here.
 */
/* The domain types travel with the services: screens import everything from
   here, and never reach into `src/data` themselves. */
export {
  CATEGORIES,
  CATEGORY_LABELS,
  SAMPLE_DATA_NOTICE,
} from '../data'
export type {
  Category,
  CheckIn,
  CrewMember,
  DayRecord,
  Insight,
  Prediction,
  Quest,
  QuestFeedback,
  Signal,
  Verdict,
} from '../data'

export type {
  DayScore,
  PredictionEngine,
  ProfileService,
  QuestRecommender,
  RankedQuest,
  RecommenderState,
  ScoredPrediction,
} from './types'

export { predictionEngine } from './predictionService'
export { questRecommender, tasteBreakdown } from './recommenderService'
export { profileService } from './profileService'
