import type { PlacedBet } from '../services'

const KEY = 'predictable.bets'

/**
 * The bets the user placed. Read back, like the wild card ledger and unlike
 * the reports: a balance the user cannot see the workings of is a number they
 * have to take on trust, which is the thing this app exists to argue with.
 *
 * What goes in is the choice and the terms it was taken at, and nothing
 * else. Whether it won, what it paid and what the balance stands at are
 * worked out from here on every read — the same discipline the streak
 * follows, and for the same reason: a stored total is a total that can drift
 * away from the days behind it.
 */
export interface BetStore {
  all(): PlacedBet[]
  /** Adds one, or returns the ledger unchanged if that bet is already in. */
  place(bet: PlacedBet): PlacedBet[]
  clear(): void
}

export const betStore: BetStore = {
  all() {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed.filter(isPlacedBet)
    } catch {
      return []
    }
  },

  place(bet) {
    const held = this.all()
    // One bet per bet. Doubling down later in the day would be a second
    // stake at the first one's odds, which is not what the card offered.
    if (held.some((b) => b.betId === bet.betId)) return held
    const next = [...held, bet]
    write(next)
    return next
  },

  clear() {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // The caller resets its own state either way.
    }
  },
}

function write(bets: PlacedBet[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(bets))
  } catch {
    // Nothing the user could do about it, and a warning that their bet may
    // not survive a reload is worse than the reload.
  }
}

/** Stored JSON is untrusted: an older build may have written another shape. */
function isPlacedBet(value: unknown): value is PlacedBet {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<PlacedBet>
  return (
    typeof v.betId === 'string' &&
    typeof v.day === 'string' &&
    typeof v.memberId === 'string' &&
    typeof v.memberName === 'string' &&
    typeof v.questId === 'string' &&
    typeof v.questTitle === 'string' &&
    (v.side === 'will' || v.side === 'wont') &&
    typeof v.stake === 'number' &&
    typeof v.odds === 'number' &&
    typeof v.chance === 'number' &&
    typeof v.placedAt === 'number'
  )
}
