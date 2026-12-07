import type { UserProfile } from '../services'

const KEY = 'predictable.profile'

/**
 * The profile lives in this browser and nowhere else. Every access is guarded:
 * storage throws in private windows and comes back empty when site data is
 * cleared, and none of that should take the app down.
 */
export function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    return isProfile(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    // The profile just will not survive a reload.
  }
}

export function clearProfile(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to do; the caller resets its own state either way.
  }
}

/** Stored JSON is untrusted: an older build may have written another shape. */
function isProfile(value: unknown): value is UserProfile {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<UserProfile>
  if (
    typeof v.identity !== 'object' ||
    v.identity === null ||
    typeof v.identity.name !== 'string' ||
    typeof v.identity.email !== 'string' ||
    typeof v.answers !== 'object' ||
    v.answers === null ||
    typeof v.createdAt !== 'number'
  )
    return false

  // Settings arrived later, so a profile without them is still valid; one
  // with the wrong shape is not, and must not decide who sees what.
  if (v.settings !== undefined) {
    if (
      typeof v.settings !== 'object' ||
      v.settings === null ||
      typeof v.settings.shareQuestsByDefault !== 'boolean'
    )
      return false
  }

  // Same for the cold-start swipes: an older build wrote none, and a wrong
  // shape would be folded straight into the recommender's starting state.
  if (v.coldStart !== undefined) {
    if (typeof v.coldStart !== 'object' || v.coldStart === null) return false
    for (const value of Object.values(v.coldStart)) {
      if (value !== 'more' && value !== 'less') return false
    }
  }

  // The guess is shown next to the model's own number, so a wrong shape
  // would put nonsense on the first screen the user sees.
  if (v.guess !== undefined) {
    if (
      typeof v.guess !== 'object' ||
      v.guess === null ||
      typeof v.guess.predictability !== 'number' ||
      !Number.isFinite(v.guess.predictability) ||
      typeof v.guess.ownCall !== 'string'
    )
      return false
  }

  return true
}
