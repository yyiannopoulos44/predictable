/**
 * The only thing screens import. Each service is an object behind an
 * interface, so dropping in a real model is a one-line change here.
 */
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
