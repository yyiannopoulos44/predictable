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
  { daysAgo: 4, defied: 1, total: 3, avgConfidence: 76, categories: ['movement', 'study', 'screen'] },
  { daysAgo: 5, defied: 3, total: 3, avgConfidence: 71, categories: ['social', 'food', 'movement'] },
  { daysAgo: 6, defied: 1, total: 3, avgConfidence: 80, categories: ['sleep', 'screen', 'social'] },
  { daysAgo: 7, defied: 0, total: 3, avgConfidence: 86, categories: ['study', 'movement', 'food'] },
  { daysAgo: 8, defied: 2, total: 3, avgConfidence: 74, categories: ['sleep', 'study', 'screen'] },
  { daysAgo: 9, defied: 1, total: 3, avgConfidence: 82, categories: ['screen', 'food', 'sleep'] },
  { daysAgo: 10, defied: 1, total: 3, avgConfidence: 85, categories: ['study', 'sleep', 'food'] },
  { daysAgo: 11, defied: 0, total: 3, avgConfidence: 90, categories: ['screen', 'study', 'sleep'] },
  { daysAgo: 12, defied: 2, total: 3, avgConfidence: 73, categories: ['food', 'screen', 'study'] },
  { daysAgo: 13, defied: 1, total: 3, avgConfidence: 81, categories: ['sleep', 'food', 'screen'] },
  { daysAgo: 14, defied: 0, total: 3, avgConfidence: 87, categories: ['study', 'screen', 'food'] },
]
