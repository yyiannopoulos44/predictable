import type { DayRecord } from './types'

/**
 * The last fortnight, newest first. Offsets rather than dates, so the sample
 * never goes stale. `daysAgo: 1` is yesterday; today is not here until the
 * user checks in.
 */
export const HISTORY: DayRecord[] = [
  { daysAgo: 1, defied: 2, total: 3, avgConfidence: 79, categories: ['social', 'study', 'food'] },
  { daysAgo: 2, defied: 1, total: 3, avgConfidence: 84, categories: ['screen', 'sleep', 'movement'] },
  { daysAgo: 3, defied: 0, total: 3, avgConfidence: 88, categories: ['movement', 'sleep', 'social'] },
  { daysAgo: 4, defied: 1, total: 3, avgConfidence: 76, categories: ['movement', 'sleep', 'study'] },
  { daysAgo: 5, defied: 3, total: 3, avgConfidence: 71, categories: ['sleep', 'screen', 'food'] },
  { daysAgo: 6, defied: 1, total: 3, avgConfidence: 80, categories: ['food', 'sleep', 'study'] },
  { daysAgo: 7, defied: 0, total: 3, avgConfidence: 86, categories: ['sleep', 'movement', 'food'] },
  { daysAgo: 8, defied: 2, total: 3, avgConfidence: 74, categories: ['sleep', 'movement', 'screen'] },
  { daysAgo: 9, defied: 1, total: 3, avgConfidence: 82, categories: ['study', 'movement', 'sleep'] },
  { daysAgo: 10, defied: 1, total: 3, avgConfidence: 85, categories: ['movement', 'screen', 'food'] },
  { daysAgo: 11, defied: 0, total: 3, avgConfidence: 90, categories: ['sleep', 'study', 'screen'] },
  { daysAgo: 12, defied: 2, total: 3, avgConfidence: 73, categories: ['movement', 'study', 'social'] },
  { daysAgo: 13, defied: 1, total: 3, avgConfidence: 81, categories: ['food', 'study', 'sleep'] },
  { daysAgo: 14, defied: 0, total: 3, avgConfidence: 87, categories: ['movement', 'social', 'study'] },
]
