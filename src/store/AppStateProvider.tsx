import { useCallback, useMemo, useState } from 'react'
import {
  challengeDone,
  crewChallengeFor,
  learnedFrom,
  predictionEngine,
  profileService,
  questForPrediction,
  questRecommender,
  questsDoneOn,
  sharesByDefault,
  sharesStreak,
  tasteBreakdown,
  type Answers,
  type CheckIn,
  type DailyReport,
  type FollowUpLog,
  collectReport,
  dayStamp,
  reportCard as buildReportCard,
  weekCard as buildWeekCard,
  daysOff,
  earnedIn,
  isDayOff,
  streakFrom,
  unspent,
  wildCardFor,
  verdictFor,
  type ColdStart,
  type Identity,
  type Proof,
  type ProofLog,
  type QuestFeedback,
  type QuestProof,
  type QuestProofLog,
  type WildCardToken,
  type RankedQuest,
  type RecommenderState,
  type SelfGuess,
  type UserProfile,
  type Verdict,
} from '../services'
import { AppStateContext, type AppStateValue } from './app-context'
import { clearProfile, loadProfile, saveProfile } from './profileStorage'
import { reportStore } from './reportStorage'
import { wildCardStore } from './wildCardStorage'
import type { ReportState } from './reportState'

/**
 * Where the recommender starts: the answers and the swipes, then every day
 * already filed. The reports are read here and nowhere else — during the day
 * a reaction reaches the state the moment it is given, and folding today's
 * report in on top of that would count the same tap twice.
 */
function startingState(profile: UserProfile | null, at: Date): RecommenderState {
  return learnedFrom(questRecommender.initialState(profile), reportStore.all(), at)
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  // Fixed once per session: the predictions must not change under the user
  // mid-flow just because midnight passed.
  const [today] = useState(() => new Date())

  // Read once; every later write goes through the setters below so storage
  // and state cannot drift apart.
  const [profile, setProfile] = useState<UserProfile | null>(loadProfile)

  const predictions = useMemo(
    () => predictionEngine.predictionsFor(today, profile),
    [today, profile],
  )

  const [checkIn, setCheckIn] = useState<CheckIn>({})

  /**
   * Answers to the questions held back for the evening. Today's only: they
   * are about this day, not about the person, so they are never written to
   * the profile.
   */
  const [followUps, setFollowUps] = useState<FollowUpLog>({})

  /**
   * Reports already filed. Read once: nothing in the app shows them back,
   * so there is nothing to keep in step with.
   */
  const [filed, setFiled] = useState<DailyReport[]>(() => reportStore.all())
  const [sending, setSending] = useState(false)

  const todaysReport =
    filed.find((r) => r.day === dayStamp(today)) ?? null
  const reportState: ReportState = todaysReport
    ? 'filed'
    : sending
      ? 'sending'
      : 'idle'
  const [proof, setProofLog] = useState<ProofLog>({})
  const [recommender, setRecommender] = useState<RecommenderState>(() =>
    startingState(profile, today),
  )
  const [lastReaction, setLastReaction] =
    useState<AppStateValue['lastReaction']>(null)
  /** Per-quest sharing, for this session only. The default is in the profile. */
  const [sharedQuests, setSharedQuests] = useState<Record<string, boolean>>({})

  /**
   * The photos behind today's finished quests. These are object URLs into
   * images the browser is holding for this page: nothing is uploaded, and a
   * reload loses them, which the screens say out loud.
   */
  const [questProof, setQuestProof] = useState<QuestProofLog>({})

  const shareByDefault = sharesByDefault(profile)
  const shareStreak = sharesStreak(profile)

  /** Read once: the crew is sample data and does not change in a session. */
  const crew = useMemo(() => profileService.crew(), [])

  const rankContext = useMemo(
    () => ({ today, predictions, crew, profile }),
    [today, predictions, crew, profile],
  )
  /** One challenge a week, on a day the user does not choose. */
  const wildCard = useMemo(() => wildCardFor(today, profile), [today, profile])

  /**
   * The wild card ledger: what has been earned and what has been spent.
   * Read back, unlike the reports — a reward the user cannot see is one
   * they have to take on trust.
   */
  const [wildCardTokens, setWildCardTokens] = useState<WildCardToken[]>(() =>
    wildCardStore.all(),
  )
  /** The photo that earned this week's card. Dies with the page, as all of them do. */
  const [wildCardProof, setWildCardProof] = useState<QuestProof | undefined>()

  const wildCardEarned = useMemo(
    () => (wildCard ? earnedIn(wildCardTokens, wildCard.week) : undefined),
    [wildCardTokens, wildCard],
  )
  const wildCardsHeld = useMemo(() => unspent(wildCardTokens).length, [wildCardTokens])
  /** Whether today was bought with a wild card. No quests, and the run holds. */
  const dayOff = useMemo(() => isDayOff(wildCardTokens, today), [wildCardTokens, today])

  /**
   * Finishing the challenge. The photo marks it, exactly as it does on a
   * quest: asking for a tap as well would be asking twice.
   */
  const takeWildCard = useCallback(
    (file: File) => {
      if (!wildCard || wildCard.state !== 'live') return
      const url = URL.createObjectURL(file)
      setWildCardProof((prev) => {
        if (prev) URL.revokeObjectURL(prev.url)
        return { name: file.name, url, at: Date.now() }
      })
      setWildCardTokens(
        wildCardStore.earn({
          week: wildCard.week,
          questId: wildCard.quest.id,
          title: wildCard.quest.title,
          earnedAt: Date.now(),
        }),
      )
    },
    [wildCard],
  )

  /** Spending one on today. There is no taking it back, so the screen asks twice. */
  const spendWildCard = useCallback(() => {
    setWildCardTokens(wildCardStore.spend(dayStamp(today)))
  }, [today])

  const quests = useMemo(
    // A day off is a day without quests, and that has to mean everywhere:
    // an empty list takes the pair card and the "break it with" suggestions
    // with it, and leaves nothing for the report to read as disinterest.
    () => (dayOff ? [] : questRecommender.rank(recommender, rankContext)),
    [dayOff, recommender, rankContext],
  )
  const doneToday = useMemo(
    () => questsDoneOn(recommender, today),
    [recommender, today],
  )

  /**
   * The week's group challenge. Null on a day off for the same reason the
   * ranked list is empty: a day without quests has to mean everywhere, and
   * the challenge keeps its week whether or not it is on screen today.
   */
  const crewChallenge = useMemo(
    () => (dayOff ? null : crewChallengeFor(recommender, rankContext)),
    [dayOff, recommender, rankContext],
  )

  /**
   * Whether the user finished it inside its week. A week-long challenge is
   * still finished on Friday if it was done on Tuesday, so this is not the
   * same question as "is it under Done today".
   */
  const crewChallengeDone = useMemo(
    () => challengeDone(crewChallenge, recommender),
    [crewChallenge, recommender],
  )

  /** The quest each of today's predictions is best broken with. */
  const breakers = useMemo(() => {
    const map: Record<string, RankedQuest> = {}
    for (const prediction of predictions) {
      const best = questForPrediction(quests, prediction.id)
      if (best) map[prediction.id] = best
    }
    return map
  }, [predictions, quests])
  const taste = useMemo(() => tasteBreakdown(recommender), [recommender])

  const saveIdentity = useCallback((identity: Identity) => {
    setProfile((prev) => {
      const next: UserProfile = prev
        ? { ...prev, identity }
        : { identity, answers: {}, createdAt: Date.now() }
      saveProfile(next)
      return next
    })
  }, [])

  const saveAnswers = useCallback((answers: Answers) => {
    setProfile((prev) => {
      if (!prev) return prev
      const next: UserProfile = { ...prev, answers }
      saveProfile(next)
      // The answers are what the recommender is built from, so it has to be
      // rebuilt rather than left holding the neutral starting profile.
      setRecommender(startingState(next, today))
      return next
    })
  }, [today])

  const saveColdStart = useCallback((coldStart: ColdStart) => {
    setProfile((prev) => {
      if (!prev) return prev
      const next: UserProfile = { ...prev, coldStart }
      saveProfile(next)
      // The swipes are part of what the starting state is built from, so the
      // recommender is rebuilt rather than left where the answers alone put it.
      setRecommender(startingState(next, today))
      return next
    })
  }, [today])

  const saveGuess = useCallback((guess: SelfGuess) => {
    setProfile((prev) => {
      if (!prev) return prev
      const next: UserProfile = { ...prev, guess }
      saveProfile(next)
      return next
    })
  }, [])

  const resetProfile = useCallback(() => {
    reportStore.clear()
    setFiled([])
    wildCardStore.clear()
    setWildCardTokens([])
    setWildCardProof(undefined)
    clearProfile()
    setProfile(null)
    setCheckIn({})
    setFollowUps({})
    // After the store is cleared, so the filed days go with the profile.
    setRecommender(startingState(null, today))
    setLastReaction(null)
  }, [today])

  const setFollowUp = useCallback(
    (predictionId: string, value: string) => {
      const option = predictions
        .find((p) => p.id === predictionId)
        ?.followUp?.options.find((o) => o.value === value)
      setFollowUps((prev) => ({ ...prev, [predictionId]: value }))
      if (option)
        setRecommender((prev: RecommenderState) =>
          questRecommender.liftTags(prev, option.lifts),
        )
    },
    [predictions],
  )

  /** Every nudge the answers earned, in the order they were given. */
  const questNudges = useMemo(
    () =>
      Object.entries(followUps)
        .map(
          ([id, value]) =>
            predictions
              .find((p) => p.id === id)
              ?.followUp?.options.find((o) => o.value === value)?.nudge,
        )
        .filter((n): n is string => Boolean(n)),
    [followUps, predictions],
  )

  const setVerdict = useCallback((predictionId: string, verdict: Verdict) => {
    setCheckIn((prev) => ({ ...prev, [predictionId]: verdict }))
    // Changing your mind about what happened takes the follow-up with it:
    // the question is no longer being asked, so its line has no business
    // staying on the Quests screen. The lift it already made stands — the
    // user did say it, and taking it back silently would be worse.
    setFollowUps((prev) => {
      if (!(predictionId in prev)) return prev
      const { [predictionId]: _dropped, ...rest } = prev
      return rest
    })
  }, [])

  const setProof = useCallback(
    (predictionId: string, next: Proof | null) => {
      setProofLog((prev) => {
        if (next === null) {
          const { [predictionId]: _dropped, ...rest } = prev
          return rest
        }
        return { ...prev, [predictionId]: next }
      })
    },
    [],
  )

  const resetCheckIn = useCallback(() => {
    setCheckIn({})
    setFollowUps({})
    setProofLog({})
  }, [])

  const checkInComplete =
    predictions.length > 0 && predictions.every((p) => checkIn[p.id])

  const score = useMemo(
    () =>
      checkInComplete
        ? predictionEngine.score(predictions, checkIn, proof)
        : null,
    [checkInComplete, predictions, checkIn, proof],
  )

  /**
   * Files the day. Once only: a second call on a day already filed does
   * nothing, because a report is the day, not a snapshot of this moment.
   */
  const submitReport = useCallback(() => {
    if (!score || todaysReport || sending) return
    const report = collectReport({
      today,
      score,
      predictions,
      proof,
      followUps,
      quests,
      doneToday,
      questFeedback: recommender.feedback,
      sharedQuests,
      ...(profile?.guess ? { guess: profile.guess } : {}),
    })
    setSending(true)
    void reportStore.upload(report).then(() => {
      setSending(false)
      // Read back rather than appended, so what the app believes is filed is
      // what the store actually holds.
      setFiled(reportStore.all())
    })
  }, [
    score,
    todaysReport,
    sending,
    today,
    predictions,
    proof,
    followUps,
    quests,
    doneToday,
    recommender.feedback,
    sharedQuests,
    profile,
  ])

  /**
   * The part of a filed report the user is allowed to hold up. Built from
   * the report alone rather than from today's score: the check-in does not
   * survive a reload, and a day that is filed should not lose its card
   * because the user came back to the app later. The verdict comes from the
   * same function the score uses, so the two cannot disagree.
   */
  const reportCard = useMemo(
    () =>
      todaysReport
        ? buildReportCard(todaysReport, verdictFor(todaysReport.predictability))
        : null,
    [todaysReport],
  )

  /**
   * Sharing and proof are one decision. A quest with nothing behind it
   * cannot be put in front of the crew, and the rule lives here rather than
   * only in the screen that happens to draw the switch.
   */
  /**
   * The same seven days the recommender learns from, as one postable card.
   * Built here rather than on the screen so the day's card and the week's
   * come from one place and cannot drift apart.
   */
  const weekCard = useMemo(() => buildWeekCard(filed, today), [filed, today])

  /**
   * Days in a row. Read from the filed days rather than counted up as they
   * arrive: a stored counter and the days behind it would eventually
   * disagree, and the days are the truth.
   */
  const streak = useMemo(
    () => streakFrom(filed, daysOff(wildCardTokens), today),
    [filed, wildCardTokens, today],
  )

  const toggleQuestShare = useCallback(
    (questId: string) => {
      setSharedQuests((prev) => {
        if (!prev[questId] && !questProof[questId]) return prev
        return { ...prev, [questId]: !prev[questId] }
      })
    },
    [questProof],
  )

  /**
   * Keeps a photo against a quest. The old one's object URL is released as
   * it goes: the browser holds the image until that happens, and a long
   * session of replaced shots would quietly pile them up.
   */
  const proveQuest = useCallback(
    (questId: string, file: File) => {
      const url = URL.createObjectURL(file)
      setQuestProof((prev) => {
        const old = prev[questId]
        if (old) URL.revokeObjectURL(old.url)
        return { ...prev, [questId]: { name: file.name, url, at: Date.now() } }
      })
      // The standing choice lands here rather than on "done": until there is
      // a photo there is nothing that could be shown, and a quest that has
      // already been decided on keeps the user's answer.
      setSharedQuests((prev) =>
        questId in prev ? prev : { ...prev, [questId]: shareByDefault },
      )
    },
    [shareByDefault],
  )

  const unproveQuest = useCallback((questId: string) => {
    setQuestProof((prev) => {
      const old = prev[questId]
      if (!old) return prev
      URL.revokeObjectURL(old.url)
      const next = { ...prev }
      delete next[questId]
      return next
    })
    // Taking the photo back takes the post back with it. Leaving the share
    // standing would show the crew a claim the user has just withdrawn.
    setSharedQuests((prev) => (prev[questId] ? { ...prev, [questId]: false } : prev))
  }, [])

  const setShareByDefault = useCallback(
    (value: boolean) => {
      setProfile((prev) => {
        if (!prev) return prev
        const next: UserProfile = {
          ...prev,
          settings: { ...prev.settings, shareQuestsByDefault: value },
        }
        saveProfile(next)
        return next
      })
    },
    [],
  )

  /** Whether the crew see the user's own days in a row. */
  const setShareStreak = useCallback((value: boolean) => {
    setProfile((prev) => {
      if (!prev) return prev
      const next: UserProfile = {
        ...prev,
        settings: {
          shareQuestsByDefault: prev.settings?.shareQuestsByDefault ?? false,
          shareStreak: value,
        },
      }
      saveProfile(next)
      return next
    })
  }, [])

  const reactToQuest = useCallback(
    (questId: string, feedback: QuestFeedback) => {
      setRecommender((prev) => {
        const ranked = questRecommender.rank(prev, rankContext)
        const before = ranked.findIndex((r) => r.quest.id === questId)
        // Read the title while it is still on screen: a reaction can take the
        // quest out of the list, and then there is nothing left to look up.
        const title = ranked[before]?.quest.title ?? ''

        const next = questRecommender.applyFeedback(prev, questId, feedback)
        const after = questRecommender
          .rank(next, rankContext)
          .findIndex((r) => r.quest.id === questId)

        setLastReaction({ questId, title, feedback, from: before, to: after })
        return next
      })

    },
    [],
  )

  /**
   * Taking on the week's group challenge. It is an ordinary quest finished
   * the ordinary way — the photo marks it done, so it lands under Done today
   * with its sharing switch, which is the only route it has to the crew.
   */
  const takeCrewChallenge = useCallback(
    (file: File) => {
      if (!crewChallenge) return
      const questId = crewChallenge.quest.id
      proveQuest(questId, file)
      if (recommender.doneAt[questId] === undefined)
        reactToQuest(questId, 'done')
    },
    [crewChallenge, proveQuest, reactToQuest, recommender.doneAt],
  )

  const profileComplete =
    profile !== null && Object.keys(profile.answers).length > 0

  const value = useMemo<AppStateValue>(
    () => ({
      profile,
      profileComplete,
      saveIdentity,
      saveAnswers,
      saveColdStart,
      saveGuess,
      resetProfile,
      today,
      predictions,
      checkIn,
      setVerdict,
      checkInComplete,
      followUps,
      setFollowUp,
      questNudges,
      proof,
      setProof,
      score,
      resetCheckIn,
      reportState,
      submitReport,
      reportCard,
      weekCard,
      reportDays: filed.length,
      streak,
      wildCard,
      wildCardProof,
      wildCardEarned,
      wildCardTokens,
      wildCardsHeld,
      dayOff,
      takeWildCard,
      spendWildCard,
      quests,
      breakers,
      crewChallenge,
      crewChallengeDone,
      takeCrewChallenge,
      doneToday,
      sharedQuests,
      toggleQuestShare,
      questProof,
      proveQuest,
      unproveQuest,
      shareByDefault,
      setShareByDefault,
      shareStreak,
      setShareStreak,
      taste,
      questFeedback: recommender.feedback,
      reactToQuest,
      lastReaction,
    }),
    [
      profile,
      profileComplete,
      saveIdentity,
      saveAnswers,
      saveColdStart,
      saveGuess,
      resetProfile,
      today,
      predictions,
      checkIn,
      setVerdict,
      checkInComplete,
      followUps,
      setFollowUp,
      questNudges,
      proof,
      setProof,
      score,
      resetCheckIn,
      reportState,
      submitReport,
      reportCard,
      weekCard,
      streak,
      wildCard,
      wildCardProof,
      wildCardEarned,
      wildCardTokens,
      wildCardsHeld,
      dayOff,
      takeWildCard,
      spendWildCard,
      filed,
      quests,
      breakers,
      crewChallenge,
      crewChallengeDone,
      takeCrewChallenge,
      doneToday,
      sharedQuests,
      toggleQuestShare,
      questProof,
      proveQuest,
      unproveQuest,
      shareByDefault,
      setShareByDefault,
      shareStreak,
      setShareStreak,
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
