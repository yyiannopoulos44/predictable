import type { User } from './types'

/**
 * The signed-in user. `taste` and `tagAffinity` are what the recommender
 * personalises against; a real system would learn them rather than ship them.
 */
export const USER: User = {
  name: 'Nikos',
  handle: '@nikosp',
  joinedDaysAgo: 34,
  streak: 6,
  bestStreak: 11,
  defyRate: 0.38,
  taste: {
    sleep: 0.35,
    study: 0.58,
    social: 0.62,
    food: 0.71,
    movement: 0.44,
    screen: 0.4,
  },
  tagAffinity: {
    outdoors: 0.72,
    solo: 0.64,
    people: 0.55,
    discipline: 0.38,
    focus: 0.6,
    home: 0.42,
    brave: 0.45,
    treat: 0.78,
    easy: 0.68,
    medium: 0.5,
    hard: 0.32,
  },
}
