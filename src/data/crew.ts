import type { CrewMember } from './types'

/** The user's small circle. `defiedToday: null` means not checked in yet. */
export const CREW: CrewMember[] = [
  {
    id: 'mara',
    name: 'Mara',
    initials: 'MA',
    defiedToday: 3,
    streak: 9,
    status: 'Beat all three. Insufferable about it.',
  },
  {
    id: 'theo',
    name: 'Theo',
    initials: 'TH',
    defiedToday: 1,
    streak: 4,
    status: 'Took the stairs. Still took the lift down.',
  },
  {
    id: 'nina',
    name: 'Nina',
    initials: 'NI',
    defiedToday: 0,
    streak: 12,
    status: 'Completely predictable today, and fine with it.',
  },
  {
    id: 'sam',
    name: 'Sam',
    initials: 'SA',
    defiedToday: null,
    streak: 2,
    status: 'Has not checked in.',
  },
  {
    id: 'yusuf',
    name: 'Yusuf',
    initials: 'YU',
    defiedToday: 2,
    streak: 7,
    status: 'Cooked lunch. Ordered dinner.',
  },
]
