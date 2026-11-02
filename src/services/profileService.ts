import { CREW, HISTORY, INSIGHTS, USER } from '../data'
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
  summary() {
    const { name, handle, streak, bestStreak, defyRate, joinedDaysAgo } = USER
    return {
      name,
      handle,
      streak,
      bestStreak,
      defyRate,
      daysTracked: joinedDaysAgo,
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

  insights() {
    return [...INSIGHTS].sort((a, b) => b.strength - a.strength)
  },

  averagePredictability() {
    const total = HISTORY.reduce((sum, d) => sum + predictabilityOf(d), 0)
    return Math.round(total / Math.max(1, HISTORY.length))
  },

  crew() {
    // Checked in first, then by how much of today they beat.
    return [...CREW].sort((a, b) => {
      if (a.defiedToday === null) return 1
      if (b.defiedToday === null) return -1
      return b.defiedToday - a.defiedToday || b.streak - a.streak
    })
  },
}
