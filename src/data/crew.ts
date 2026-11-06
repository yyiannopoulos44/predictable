import type { CrewMember } from './types'

/** The user's small circle. `defiedToday: null` means not checked in yet. */
export const CREW: CrewMember[] = [
  {
    id: 'marina',
    name: 'Marina',
    initials: 'MA',
    defiedToday: 3,
    streak: 9,
    status: 'Beat all three. Insufferable about it.',
  },
  {
    id: 'thanasis',
    name: 'Thanasis',
    initials: 'TH',
    defiedToday: 1,
    streak: 4,
    status: 'Took the stairs. Still took the lift down.',
  },
  {
    id: 'nefeli',
    name: 'Nefeli',
    initials: 'NE',
    defiedToday: 0,
    streak: 12,
    status: 'Completely predictable today, and fine with it.',
  },
  {
    id: 'stavros',
    name: 'Stavros',
    initials: 'ST',
    defiedToday: null,
    streak: 2,
    status: 'Has not checked in.',
  },
  {
    id: 'despina',
    name: 'Despina',
    initials: 'DE',
    defiedToday: 2,
    streak: 7,
    status: 'Cooked lunch. Ordered dinner.',
  },
]
