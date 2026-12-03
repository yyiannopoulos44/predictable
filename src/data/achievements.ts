import type { Achievement } from './types'

/**
 * Deliberately none of these are for turning up every day. A streak rewards
 * the one thing this app is not about — being the same tomorrow as today —
 * so every badge here is for range or for nerve.
 */
export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-break',
    title: 'First real break',
    detail: 'Break something the model was at least 80% sure about.',
  },
  {
    id: 'ninety',
    title: 'Broke a 90% prediction',
    detail: 'Prove it wrong on a day it was almost certain.',
  },
  {
    id: 'clean-sweep',
    title: 'All three in one day',
    detail: 'Break every prediction the model made in a single day.',
  },
  {
    id: 'five-categories',
    title: 'Five categories in a week',
    detail: 'Be unpredictable across five different parts of your day.',
  },
  {
    id: 'six-categories',
    title: 'Every category in a fortnight',
    detail: 'Sleep, study, social, food, movement and screen — all six.',
  },
  {
    id: 'backed-it',
    title: 'Backed one up',
    detail: 'Put a photo, a note or a witness behind a break.',
  },
]
