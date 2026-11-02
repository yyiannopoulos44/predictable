import type { DayRecord } from './types'

/**
 * The last fortnight, newest first. Offsets rather than dates, so the sample
 * never goes stale. `daysAgo: 1` is yesterday; today is not here until the
 * user checks in.
 */
export const HISTORY: DayRecord[] = [
  { daysAgo: 1, defied: 2, total: 3, avgConfidence: 79 },
  { daysAgo: 2, defied: 1, total: 3, avgConfidence: 84 },
  { daysAgo: 3, defied: 0, total: 3, avgConfidence: 88 },
  { daysAgo: 4, defied: 1, total: 3, avgConfidence: 76 },
  { daysAgo: 5, defied: 3, total: 3, avgConfidence: 71 },
  { daysAgo: 6, defied: 1, total: 3, avgConfidence: 80 },
  { daysAgo: 7, defied: 0, total: 3, avgConfidence: 86 },
  { daysAgo: 8, defied: 2, total: 3, avgConfidence: 74 },
  { daysAgo: 9, defied: 1, total: 3, avgConfidence: 82 },
  { daysAgo: 10, defied: 1, total: 3, avgConfidence: 85 },
  { daysAgo: 11, defied: 0, total: 3, avgConfidence: 90 },
  { daysAgo: 12, defied: 2, total: 3, avgConfidence: 73 },
  { daysAgo: 13, defied: 1, total: 3, avgConfidence: 81 },
  { daysAgo: 14, defied: 0, total: 3, avgConfidence: 87 },
]
