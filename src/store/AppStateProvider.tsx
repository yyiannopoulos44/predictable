import { useCallback, useMemo, useState } from 'react'
import {
  predictionEngine,
  profileService,
  questRecommender,
  tasteBreakdown,
  type CheckIn,
  type QuestFeedback,
  type RecommenderState,
  type Verdict,
} from '../services'
import { AppStateContext, type AppStateValue } from './app-context'

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  // Fixed once per session: the predictions must not change under the user
  // mid-flow just because midnight passed.
  const [today] = useState(() => new Date())
  const predictions = useMemo(
    () => predictionEngine.predictionsFor(today),
    [today],
  )

  /** The streak the user walks in with, before today counts. */
  const streakBefore = useMemo(() => profileService.summary().streak, [])

  const [checkIn, setCheckIn] = useState<CheckIn>({})
  const [recommender, setRecommender] = useState<RecommenderState>(() =>
    questRecommender.initialState(),
  )
  const [lastReaction, setLastReaction] =
    useState<AppStateValue['lastReaction']>(null)

  const quests = useMemo(() => questRecommender.rank(recommender), [recommender])
  const taste = useMemo(() => tasteBreakdown(recommender), [recommender])

  const setVerdict = useCallback((predictionId: string, verdict: Verdict) => {
    setCheckIn((prev) => ({ ...prev, [predictionId]: verdict }))
  }, [])

  const resetCheckIn = useCallback(() => setCheckIn({}), [])

  const checkInComplete =
    predictions.length > 0 && predictions.every((p) => checkIn[p.id])

  const score = useMemo(
    () =>
      checkInComplete
        ? predictionEngine.score(predictions, checkIn, streakBefore)
        : null,
    [checkInComplete, predictions, checkIn, streakBefore],
  )

  const reactToQuest = useCallback(
    (questId: string, feedback: QuestFeedback) => {
      setRecommender((prev) => {
        const before = questRecommender
          .rank(prev)
          .findIndex((r) => r.quest.id === questId)
        const next = questRecommender.applyFeedback(prev, questId, feedback)
        const after = questRecommender
          .rank(next)
          .findIndex((r) => r.quest.id === questId)
        setLastReaction({ questId, feedback, from: before, to: after })
        return next
      })
    },
    [],
  )

  const value = useMemo<AppStateValue>(
    () => ({
      today,
      predictions,
      checkIn,
      setVerdict,
      checkInComplete,
      score,
      resetCheckIn,
      quests,
      taste,
      questFeedback: recommender.feedback,
      reactToQuest,
      lastReaction,
    }),
    [
      today,
      predictions,
      checkIn,
      setVerdict,
      checkInComplete,
      score,
      resetCheckIn,
      quests,
      taste,
      recommender.feedback,
      reactToQuest,
      lastReaction,
    ],
  )

  return (
    <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
  )
}
