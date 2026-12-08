import type { CrewMember } from './types'

/**
 * The user's small circle.
 *
 * The scores arrived in phase 10, with the leaderboard. They are spread so
 * the board makes its own point without a word of explanation: Nefeli has
 * the longest run on the screen by a distance and sits at the bottom of it,
 * because thirty-one days of turning up is thirty-one days of being easy to
 * read. Thanasis has no run at all and is top. A board where the streak and
 * the rank pointed the same way would teach the opposite of what it says.
 *
 * Which is why Nefeli shows hers. She used to keep that number to herself,
 * and the one person on the board who most needed to be read against her own
 * run was the one person whose run was not on it. Despina still hides hers,
 * so the hidden case is still in the data and still checked.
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
    streak: 12,
    sharesStreak: true,
    predictability: 71,
    daysTracked: 28,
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
    streak: 0,
    sharesStreak: true,
    predictability: 48,
    daysTracked: 19,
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
    streak: 31,
    sharesStreak: true,
    predictability: 83,
    daysTracked: 41,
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
    streak: 4,
    sharesStreak: true,
    predictability: 55,
    daysTracked: 12,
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
    streak: 7,
    sharesStreak: false,
    predictability: 66,
    daysTracked: 23,
  },
]
