import { CREW, HISTORY, INSIGHTS, USER } from '../data'
import type { ProfileService } from './types'

const DAY = 24 * 60 * 60 * 1000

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
      return { ...record, date, label: labelFor(date, record.daysAgo) }
    })
  },

  insights() {
    return [...INSIGHTS].sort((a, b) => b.strength - a.strength)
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
