import type { Insight } from './types'

/**
 * What the model claims to have worked out. The You screen shows these so the
 * prediction engine does not feel like a black box.
 */
export const INSIGHTS: Insight[] = [
  {
    id: 'mornings-fixed',
    category: 'sleep',
    label: 'Your mornings are the most fixed part of you',
    detail:
      'Wake, phone, coffee, in that order, on 27 of the last 30 weekdays.',
    strength: 0.91,
  },
  {
    id: 'evenings-open',
    category: 'social',
    label: 'Your evenings are where you are hardest to call',
    detail: 'After 19:00 the model is right about half the time. It guesses.',
    strength: 0.34,
  },
  {
    id: 'deadline-shape',
    category: 'study',
    requires: { studies: ['yes'] },
    label: 'You work to the deadline, not to the plan',
    detail: 'Real study starts within 48 hours of a due date, every time.',
    strength: 0.78,
  },
  {
    id: 'wednesday-dip',
    category: 'movement',
    requires: { sport: ['gym', 'running', 'team', 'swimming', 'dance', 'cycling'] },
    label: 'Wednesday is where plans go to die',
    detail: 'Four of your last six skipped sessions were on a Wednesday.',
    strength: 0.65,
  },
  {
    id: 'weekend-drift',
    category: 'sleep',
    label: 'Your weekend runs two hours behind your week',
    detail: 'Everything shifts: waking, eating, and when you give up on work.',
    strength: 0.72,
  },
  {
    id: 'shift-shape',
    category: 'study',
    requires: { works: ['part', 'full'] },
    label: 'Your week bends around your shifts',
    detail: 'Everything else gets scheduled in the gaps they leave.',
    strength: 0.69,
  },
  {
    id: 'screen-gaps',
    category: 'screen',
    label: 'Your phone fills every gap, not every hour',
    detail: 'Long stretches without it, then twenty minutes the moment you stop.',
    strength: 0.58,
  },
  {
    id: 'food-rhythm',
    category: 'food',
    label: 'You eat when you are free, not when you are hungry',
    detail: 'Meal times move with your calendar, by up to three hours.',
    strength: 0.62,
  },
]
