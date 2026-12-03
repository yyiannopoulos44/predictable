import { CREW, HISTORY, INSIGHTS, QUESTS, USER } from '../data'
import { fitsProfile, handleFor, initialsFor } from './profileBuilder'
import type { ProfileService } from './types'

const DAY = 24 * 60 * 60 * 1000

/**
 * The history keeps the day's mean confidence and how many were defied, which
 * is enough to rebuild the score the engine gives a live day.
 */
function predictabilityOf(d: { total: number; defied: number; avgConfidence: number }) {
  return Math.round(
    ((d.total - d.defied) * d.avgConfidence +
      d.defied * (100 - d.avgConfidence)) /
      Math.max(1, d.total),
  )
}

/** "Yesterday", "Mon", … — short enough for a row label. */
function labelFor(date: Date, daysAgo: number): string {
  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })
}

export const profileService: ProfileService = {
  summary(profile) {
    const { streak, bestStreak, defyRate, joinedDaysAgo } = USER
    // The streak history stays sample data; only who you are is yours.
    const identity = profile?.identity
    return {
      name: identity?.name || USER.name,
      handle: identity ? handleFor(identity) : USER.handle,
      initials: identity ? initialsFor(identity) : USER.name.slice(0, 2).toUpperCase(),
      streak,
      bestStreak,
      defyRate,
      daysTracked: profile
        ? Math.max(1, Math.round((Date.now() - profile.createdAt) / 86_400_000))
        : joinedDaysAgo,
    }
  },

  history() {
    const now = Date.now()
    return HISTORY.map((record) => {
      const date = new Date(now - record.daysAgo * DAY)
      return {
        ...record,
        date,
        label: labelFor(date, record.daysAgo),
        predictability: predictabilityOf(record),
      }
    })
  },

  insights(profile) {
    // Telling someone who does not study that they work to the deadline is
    // the kind of detail that gives a mockup away.
    return INSIGHTS.filter((insight) => fitsProfile(insight.requires, profile))
      .slice()
      .sort((a, b) => b.strength - a.strength)
  },

  averagePredictability() {
    const total = HISTORY.reduce((sum, d) => sum + predictabilityOf(d), 0)
    return Math.round(total / Math.max(1, HISTORY.length))
  },

  crew() {
    // Alphabetical, deliberately. Any other order is a league table.
    return [...CREW].sort((a, b) => a.name.localeCompare(b.name))
  },

  crewShares() {
    return this.crew().map((member) => ({
      member,
      quests: member.sharedQuests
        .map((id) => QUESTS.find((q) => q.id === id))
        .filter((q): q is (typeof QUESTS)[number] => q !== undefined),
    }))
  },
}
