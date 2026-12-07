import type { WildCardToken } from '../services'

const KEY = 'predictable.wildcards'

/**
 * The wild card ledger. Unlike the reports, this one is read back: a token
 * the user cannot see is a reward they have to take on trust, which is the
 * opposite of what it is for.
 *
 * The photo that earned a token is not in here. It is an object URL held by
 * the open page, like every other proof in this app, and it is gone on
 * reload — the token is the durable half, and the picture was only ever the
 * gesture that earned it.
 */
export interface WildCardStore {
  all(): WildCardToken[]
  /** Adds a token, or returns the ledger unchanged if that week has one. */
  earn(token: WildCardToken): WildCardToken[]
  /** Spends the oldest unspent token on `day`. Unchanged if none is held. */
  spend(day: string): WildCardToken[]
  clear(): void
}

export const wildCardStore: WildCardStore = {
  all() {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed.filter(isToken)
    } catch {
      return []
    }
  },

  earn(token) {
    const held = this.all()
    // One a week is the whole shape of the thing. A second one would mean
    // the challenge could be farmed, and a day off would stop costing
    // anything.
    if (held.some((t) => t.week === token.week)) return held
    const next = [...held, token]
    write(next)
    return next
  },

  spend(day) {
    const held = this.all()
    // Oldest first, so a token does not sit in the ledger forever while
    // newer ones get spent around it.
    const index = held.findIndex((t) => t.spentOn === undefined)
    if (index === -1) return held
    const next = held.map((t, i) => (i === index ? { ...t, spentOn: day } : t))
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

function write(tokens: WildCardToken[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(tokens))
  } catch {
    // Nothing the user could do about it, and telling them their reward may
    // not survive a reload is worse than the reload.
  }
}

/** Stored JSON is untrusted: an older build may have written another shape. */
function isToken(value: unknown): value is WildCardToken {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<WildCardToken>
  return (
    typeof v.week === 'string' &&
    typeof v.questId === 'string' &&
    typeof v.title === 'string' &&
    typeof v.earnedAt === 'number' &&
    (v.spentOn === undefined || typeof v.spentOn === 'string')
  )
}
