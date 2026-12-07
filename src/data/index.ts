/**
 * The only door into the sample data. Services import from here; screens do
 * not import from this folder at all.
 */
export * from './types'
export { PREDICTION_SEEDS } from './predictions'
export { QUESTS } from './quests'
export { USER } from './user'
export { CREW } from './crew'
export { HISTORY } from './history'
export { INSIGHTS } from './insights'
export { ACHIEVEMENTS } from './achievements'
export { QUESTION_STEPS, ALL_QUESTIONS } from './profileQuestions'
export { YESTERDAY_STEP } from './yesterdayQuestions'

/** Shown wherever the app needs to say out loud that none of this is real. */
export const SAMPLE_DATA_NOTICE =
  'Every prediction, quest and friend in this app is made up for a university project.'
