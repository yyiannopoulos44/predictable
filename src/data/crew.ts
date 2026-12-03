import type { CrewMember } from './types'

/**
 * The user's small circle. No scores here on purpose: the screen shows what
 * people chose to share, not how they are doing.
 */
export const CREW: CrewMember[] = [
  {
    id: 'marina',
    routine: ['movement', 'social'],
    lovedQuests: [
      'long-way',
      'off-a-stop-early',
      'one-real-question',
      'thank-someone',
      'stairs-only',
      'leave-the-bus',
    ],
    name: 'Marina',
    initials: 'MA',
    status: 'Walks everywhere and will tell you about it.',
    sharedQuests: ['long-way', 'off-a-stop-early', 'thank-someone'],
  },
  {
    id: 'thanasis',
    routine: ['movement', 'study', 'screen'],
    lovedQuests: [
      'stairs-only',
      'hardest-first',
      'twenty-five',
      'finish-something',
      'off-a-stop-early',
      'phone-another-room',
      'grey-screen',
      'quiet-till-noon',
    ],
    name: 'Thanasis',
    initials: 'TH',
    status: 'Took the stairs. Still took the lift down.',
    sharedQuests: ['stairs-only', 'hardest-first'],
  },
  {
    id: 'nefeli',
    routine: ['sleep', 'screen'],
    lovedQuests: [
      'curtains-open',
      'no-phone-meal',
      'charge-it-away',
      'quiet-till-noon',
      'lights-out',
      'no-screen-hour',
    ],
    name: 'Nefeli',
    initials: 'NE',
    status: 'Phone across the room since October.',
    sharedQuests: ['charge-it-away', 'no-phone-meal', 'curtains-open'],
  },
  {
    id: 'stavros',
    routine: ['food', 'study', 'sleep'],
    lovedQuests: [
      'cook-it',
      'cook-twice',
      'shop-from-a-list',
      'eat-at-a-table',
      'one-page',
      'twenty-five',
      'curtains-open',
      'put-the-day-away',
    ],
    name: 'Stavros',
    initials: 'ST',
    status: 'Cooks on Sunday for the whole week.',
    sharedQuests: [],
  },
  {
    id: 'despina',
    routine: ['social', 'food'],
    lovedQuests: [
      'new-coffee',
      'cannot-pronounce',
      'be-the-inviter',
      'thank-someone',
      'call-dont-text',
      'one-real-question',
    ],
    name: 'Despina',
    initials: 'DE',
    status: 'Knows every counter in town.',
    sharedQuests: ['new-coffee', 'cannot-pronounce'],
  },
]
