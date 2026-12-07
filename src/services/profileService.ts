import {
  ACHIEVEMENTS,
  CATEGORIES,
  CREW,
  HISTORY,
  INSIGHTS,
  QUESTS,
  USER,
} from '../data'
import type { Category } from '../data'
import { fitsProfile, handleFor, initialsFor } from './profileBuilder'
import type {
  DayScore,
  ProfileService,
  ScoredAchievement,
  WeeklyComparison,
} from './types'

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

/**
 * How many distinct categories were guessed about over the last `days`, plus
 * today's if it has been scored. Variety is measured over what the model
 * actually asked about, not over what exists.
 */
function categoriesWithin(days: number, today: DayScore | null): Set<Category> {
  const seen = new Set<Category>()
  for (const day of HISTORY) {
    if (day.daysAgo <= days) for (const c of day.categories) seen.add(c)
  }
  for (const line of today?.lines ?? []) seen.add(line.prediction.category)
  return seen
}

/** "Yesterday", "Mon", … — short enough for a row label. */
function labelFor(date: Date, daysAgo: number): string {
  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })
}

export const profileService: ProfileService = {
  summary(profile) {
    const { defyRate, joinedDaysAgo } = USER
    // Who you are is yours; the rest of this is sample data. The streak is
    // not here at all: it is derived from the filed days, in `streak.ts`.
    const identity = profile?.identity
    return {
      name: identity?.name || USER.name,
      handle: identity ? handleFor(identity) : USER.handle,
      initials: identity ? initialsFor(identity) : USER.name.slice(0, 2).toUpperCase(),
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

  weeklyComparison(): WeeklyComparison {
    const inWindow = (from: number, to: number) =>
      HISTORY.filter((d) => d.daysAgo >= from && d.daysAgo <= to)

    const mean = (days: typeof HISTORY) =>
      days.length === 0
        ? 0
        : Math.round(
            days.reduce((sum, d) => sum + predictabilityOf(d), 0) / days.length,
          )

    const recent = inWindow(1, 7)
    const previous = inWindow(8, 14)
    const thisWeek = mean(recent)
    const lastWeek = mean(previous)

    const before = new Set<Category>(previous.flatMap((d) => d.categories))
    const newCategories = [
      ...new Set(
        recent.flatMap((d) => d.categories).filter((c) => !before.has(c)),
      ),
    ]

    return { thisWeek, lastWeek, change: thisWeek - lastWeek, newCategories }
  },

  achievements(today) {
    const brokeToday = today?.lines.filter((l) => l.verdict === 'defied') ?? []
    const week = categoriesWithin(7, today)
    const fortnight = categoriesWithin(14, today)

    // History keeps only the day's mean confidence, so a confident day with a
    // break is the closest it can get to "broke a confident prediction".
    const confidentBreakInHistory = (threshold: number) =>
      HISTORY.some((d) => d.defied > 0 && d.avgConfidence >= threshold)

    const earned: Record<string, boolean> = {
      'first-break':
        brokeToday.some((l) => l.prediction.confidence >= 80) ||
        confidentBreakInHistory(80),
      ninety:
        brokeToday.some((l) => l.prediction.confidence >= 90) ||
        confidentBreakInHistory(90),
      'clean-sweep':
        (today !== null && today.defied === today.total && today.total > 0) ||
        HISTORY.some((d) => d.defied === d.total && d.total > 0),
      'five-categories': week.size >= 5,
      'six-categories': fortnight.size >= CATEGORIES.length,
      'backed-it': brokeToday.some((l) => l.proof !== undefined),
    }

    // Capped at the target: "6 of 5" is nonsense wherever it is printed, and
    // the screen only avoids printing it because an earned badge says
    // "Earned" instead.
    const towards = (have: number, need: number) => ({ have: Math.min(have, need), need })
    const progress: Record<string, { have: number; need: number }> = {
      'five-categories': towards(week.size, 5),
      'six-categories': towards(fortnight.size, CATEGORIES.length),
    }

    const scored: ScoredAchievement[] = ACHIEVEMENTS.map((achievement) => ({
      achievement,
      earned: earned[achievement.id] ?? false,
      progress: progress[achievement.id],
    }))

    // Earned first, so the screen opens on what has been done.
    return scored.sort((a, b) => Number(b.earned) - Number(a.earned))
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
