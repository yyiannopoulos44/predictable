import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  betFor,
  challengeDone,
  leaderboard,
  lifetimeFrom,
  photoReviewer,
  readPhoto,
  crewChallengeFor,
  learnedFrom,
  betWeekFrom,
  placedFrom,
  predictionEngine,
  refusalFor,
  profileService,
  questById,
  pointsSoFar,
  questsForDay,
  selectionState,
  weekPointsFrom,
  worthOf,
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
  dayOffRefusalFor,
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
  type Quest,
  type QuestFeedback,
  type AcceptedPhoto,
  type PhotoVerdict,
  type QuestProof,
  type QuestProofLog,
  type WildCardToken,
  type Bet,
  type BetWeek,
  type BetRefusal,
  type BetSide,
  type BoardRow,
  type PlacedBet,
  type RankedQuest,
  type RecommenderState,
  type SelfGuess,
  type UserProfile,
  type Verdict,
} from '../services'
import { AppStateContext, type AppStateValue } from './app-context'
import { betStore } from './betStorage'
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
  /**
   * The same state as it stood this morning, held apart from the live one.
   * Today's quests are chosen from this, so a reaction takes its own card
   * off the day and puts another in its place instead of re-picking places
   * it had nothing to do with. What the tap moved is waiting tomorrow.
   */
  const [morning, setMorning] = useState<RecommenderState>(() =>
    startingState(profile, today),
  )
  /** Both sides of it, whenever the answers underneath change. */
  const rebuildRecommender = useCallback(
    (next: UserProfile | null) => {
      const start = startingState(next, today)
      setMorning(start)
      setRecommender(start)
    },
    [today],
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
  /**
   * The last verdict on each quest's photo, approved or not. Kept because a
   * refusal the user cannot read is worse than no refusal at all: they would
   * tap the camera again and watch nothing happen.
   */
  const [questReview, setQuestReview] = useState<Record<string, PhotoVerdict>>({})
  /** Which photos are with the reviewer. The real one is a network call. */
  const [reviewing, setReviewing] = useState<Record<string, boolean>>({})
  /**
   * Every photo accepted today, by its hash. The same shot cannot finish two
   * quests, and this is the only thing that remembers enough to notice.
   */
  const [acceptedPhotos, setAcceptedPhotos] = useState<AcceptedPhoto[]>([])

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

  /* ------------------------------------------------------------------ *
   * The bets.
   * ------------------------------------------------------------------ */

  /**
   * The clock. `today` is fixed for the session so the predictions cannot
   * change under the user at midnight, but a bet arrives, closes and
   * resolves inside its own day, so something here has to tick. A minute is
   * as fine as this needs: the three times it is compared against land on
   * the half hour.
   */
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  /**
   * Minutes the user has skipped with the sample control on the card.
   *
   * A bet that resolves at half past eight in the evening cannot be
   * demonstrated at eleven in the morning, and "come back tonight" is an
   * invisible feature to anybody marking this. So the card carries a way to
   * move its own clock — labelled as sample data, like everything else here
   * that is not real, and the card says how far it has been moved. Nothing
   * else in the app reads this clock.
   */
  const [skipped, setSkipped] = useState(0)
  const betClock = useMemo(
    () => new Date(now.getTime() + skipped * 60_000),
    [now, skipped],
  )

  /** The bets placed so far. Read back: the balance is built from them. */
  const [placedBets, setPlacedBets] = useState<PlacedBet[]>(() => betStore.all())

  /**
   * Today's bet. Null on a day off, for the same reason the ranked list is
   * empty and the group challenge is gone: a day the user bought off is a
   * day the app does not ask them for anything, and this is the one thing
   * here that asks for something back.
   */
  const bet = useMemo<Bet | null>(
    () => (dayOff ? null : betFor(recommender, rankContext, betClock)),
    [betClock, dayOff, recommender, rankContext],
  )

  /** The user's own bet on it, if they took it. */
  const myBet = useMemo(
    () => placedBets.find((b) => b.betId === bet?.id),
    [bet?.id, placedBets],
  )

  /**
   * This week's bets and what they came to, worked out on every read from
   * the bets placed. No total is stored, so none can drift.
   */
  const betWeek = useMemo<BetWeek>(
    () => betWeekFrom(placedBets, betClock),
    [betClock, placedBets],
  )

  /**
   * What the user's own bet came to, once the day has answered. Read off the
   * week rather than worked out again on the card: screens do not compute,
   * and two copies of the arithmetic would be two places for the sign to go
   * the wrong way.
   */
  const myBetResult = useMemo(
    () => betWeek.settled.find((row) => row.bet.betId === bet?.id)?.result,
    [betWeek.settled, bet?.id],
  )

  /** Why they cannot bet, or null. The card prints this rather than guessing. */
  const betRefusal = useMemo<BetRefusal | null>(
    () => refusalFor(bet, myBet),
    [bet, myBet],
  )

  /**
   * Takes the bet. There is no taking it back — what the quest pays is on
   * the week either way from the moment it is placed, which is why the card
   * asks twice, as spending a wild card does.
   */
  const placeBet = useCallback(
    (side: BetSide) => {
      if (!bet || refusalFor(bet, myBet) !== null) return
      setPlacedBets(betStore.place(placedFrom(bet, side)))
    },
    [bet, myBet],
  )

  /**
   * The sample control: forward to the next thing that happens. Before the
   * bet lands that is the bet arriving, so the user can take it; after that
   * it is the result. The locked stretch in between is skipped, because
   * waiting is the one part of this nobody needs to see demonstrated.
   */
  const skipToNext = useCallback(() => {
    if (!bet) return
    const minutes = betClock.getHours() * 60 + betClock.getMinutes()
    const next =
      minutes < bet.sentAt
        ? bet.sentAt
        : minutes < bet.resolvesAt
          ? bet.resolvesAt
          : null
    if (next === null) return
    setSkipped((prev) => prev + (next - minutes))
  }, [bet, betClock])

  /**
   * Reads a photo, puts it to the reviewer, and records what came back.
   * Shared by the quests, the wild card and the group challenge, because
   * "a photo is what finishes it" has to mean the same thing in all three.
   */
  const submitForReview = useCallback(
    async (quest: Quest, file: File, accepted: AcceptedPhoto[]) => {
      setReviewing((prev) => ({ ...prev, [quest.id]: true }))
      try {
        const photo = await readPhoto(file)
        const verdict = await photoReviewer.review(photo, {
          quest,
          now: today,
          accepted,
        })
        setQuestReview((prev) => ({ ...prev, [quest.id]: verdict }))
        return verdict
      } finally {
        setReviewing((prev) => {
          const next = { ...prev }
          delete next[quest.id]
          return next
        })
      }
    },
    [today],
  )

  /**
   * Finishing the challenge. The photo marks it, exactly as it does on a
   * quest: asking for a tap as well would be asking twice.
   */
  const takeWildCard = useCallback(
    async (file: File) => {
      if (!wildCard || wildCard.state !== 'live') return

      // The one thing in this app that can be spent, so it is the last place
      // a photo should go unexamined.
      const verdict = await submitForReview(
        wildCard.quest,
        file,
        acceptedPhotos,
      )
      if (!verdict.approved) return

      const url = URL.createObjectURL(file)
      setWildCardProof((prev) => {
        if (prev) URL.revokeObjectURL(prev.url)
        return { name: file.name, url, at: Date.now() }
      })
      setAcceptedPhotos((prev) => [
        ...prev.filter((a) => a.questId !== wildCard.quest.id),
        { questId: wildCard.quest.id, title: wildCard.quest.title, hash: verdict.hash },
      ])
      setWildCardTokens(
        wildCardStore.earn({
          week: wildCard.week,
          questId: wildCard.quest.id,
          title: wildCard.quest.title,
          earnedAt: Date.now(),
        }),
      )
    },
    [acceptedPhotos, submitForReview, wildCard],
  )

  /** Spending one on today. There is no taking it back, so the screen asks twice. */
  /**
   * Why today cannot be bought off, or null when it can. Derived here and
   * read by the screen, so the rule is in one place: a filed day is not a
   * day a wild card has anything to buy.
   */
  const dayOffRefusal = useMemo(
    () => dayOffRefusalFor(wildCardsHeld, dayOff, todaysReport !== null),
    [wildCardsHeld, dayOff, todaysReport],
  )

  const spendWildCard = useCallback(() => {
    // The guard lives with the action, not only on the button that calls
    // it: "a day off cannot be bought twice, or bought after the fact" has
    // to mean the same thing wherever it is asked.
    if (dayOffRefusal) return
    setWildCardTokens(wildCardStore.spend(dayStamp(today)))
  }, [today, dayOffRefusal])

  const quests = useMemo(
    // A day off is a day without quests, and that has to mean everywhere:
    // an empty list takes the pair card and the "break it with" suggestions
    // with it, and leaves nothing for the report to read as disinterest.
    () => (dayOff ? [] : questRecommender.rank(recommender, rankContext)),
    [dayOff, recommender, rankContext],
  )
  /**
   * The day's quests: the ones that count. Their worths add up to ten, so
   * how many there are is whatever the day's shape came to — between two
   * and five. The full ranking stays above for everything that reads it,
   * but this is the list the user is given.
   */
  const dayQuests = useMemo(
    () =>
      dayOff
        ? []
        : questsForDay(
            questRecommender.rank(
              selectionState(morning, recommender),
              rankContext,
            ),
            today,
          ),
    [dayOff, morning, recommender, rankContext, today],
  )
  const doneToday = useMemo(
    () => questsDoneOn(recommender, today),
    [recommender, today],
  )
  /** What the day's quests are worth in full, as this session has them. */
  const dayWorthLive = useMemo(() => worthOf(dayQuests), [dayQuests])
  /**
   * What this session can see of today: the day's quests with a photo
   * behind them. A photo is held by the open page, so a reload takes this
   * back to nothing even on a day the user finished three quests — which is
   * why it is not the figure the screens print.
   */
  const dayPointsLive = useMemo(
    () => pointsSoFar(dayQuests, doneToday.map((quest) => quest.id)),
    [dayQuests, doneToday],
  )
  /**
   * Monday to today. Filed days carry what they paid; today is handed in
   * live, because it is not over and the user should see it move.
   */
  const pointsWeek = useMemo(
    () => weekPointsFrom(filed, today, { got: dayPointsLive, of: dayWorthLive }),
    [dayPointsLive, dayWorthLive, filed, today],
  )
  /**
   * What today has paid, as the week counts it — this session's view or the
   * filed record, whichever remembers more of the day.
   *
   * The screens read this rather than the live figure so that one day is
   * one number. Printing the live one next to the week put two answers
   * about today on a single line of the Quests card: "0 so far" beside a
   * week that had four of today's points in it, after a reload had taken
   * the photographs with it.
   */
  const todayPaid = useMemo(
    () => pointsWeek.days.find((day) => day.day === dayStamp(today)),
    [pointsWeek, today],
  )
  const dayPoints = todayPaid?.got ?? dayPointsLive
  /**
   * And what it asked for, from the same side as what it paid. These two
   * are printed next to each other on Results and read as one fraction, so
   * taking them from different places is how you get "4 of 0": the record
   * remembering a day the user then bought off with a wild card.
   */
  const dayWorth = todayPaid?.of ?? dayWorthLive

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
      rebuildRecommender(next)
      return next
    })
  }, [rebuildRecommender])

  const saveColdStart = useCallback((coldStart: ColdStart) => {
    setProfile((prev) => {
      if (!prev) return prev
      const next: UserProfile = { ...prev, coldStart }
      saveProfile(next)
      // The swipes are part of what the starting state is built from, so the
      // recommender is rebuilt rather than left where the answers alone put it.
      rebuildRecommender(next)
      return next
    })
  }, [rebuildRecommender])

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
    betStore.clear()
    setPlacedBets([])
    setSkipped(0)
    setWildCardProof(undefined)
    clearProfile()
    setProfile(null)
    setCheckIn({})
    setFollowUps({})
    // After the store is cleared, so the filed days go with the profile.
    rebuildRecommender(null)
    setLastReaction(null)
  }, [rebuildRecommender])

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

  /** The day as it stands, ready to be written down. */
  const dayReport = useCallback(
    () =>
      score
        ? collectReport({
            today,
            score,
            predictions,
            proof,
            followUps,
            dayQuests,
            doneToday,
            questFeedback: recommender.feedback,
            sharedQuests,
            ...(profile?.guess ? { guess: profile.guess } : {}),
          })
        : null,
    [
      score,
      today,
      predictions,
      proof,
      followUps,
      dayQuests,
      doneToday,
      recommender.feedback,
      sharedQuests,
      profile,
    ],
  )

  /**
   * Files the day. Once only: a second call on a day already filed does
   * nothing, because a report is the day, not a snapshot of this moment.
   */
  const submitReport = useCallback(() => {
    if (!score || todaysReport || sending) return
    const report = dayReport()
    if (!report) return
    setSending(true)
    void reportStore.upload(report).then(() => {
      setSending(false)
      // Read back rather than appended, so what the app believes is filed is
      // what the store actually holds.
      setFiled(reportStore.all())
    })
  }, [score, todaysReport, sending, dayReport])

  /**
   * A day is filed once, and the day goes on.
   *
   * Finishing a quest after filing used to leave those points on the Quests
   * screen and nowhere else: the week read the snapshot, so the card said
   * "4 so far" directly above a week that did not have the four in it, and
   * at midnight they were gone for good — the report had been written at
   * the moment of the button and the day had moved since. This brings the
   * record up with the day.
   *
   * **Upward only.** A finished quest lives in a photograph the open page
   * is holding, so a reload takes the live day back to nothing while the
   * record still has the four. Firing on any difference, a second check-in
   * after that reload would have written the empty day over the full one
   * and lost it for good. A day's points are earned; nothing here is
   * allowed to un-earn them, and a session that has lost its photographs
   * is the last thing that should be trusted to.
   *
   * It is not a second filing. `reportStore.upload` is keyed by the day and
   * replaces, there is still one report per day, and `sending` is left
   * alone because nothing here is the user pressing anything.
   */
  useEffect(() => {
    if (!todaysReport || sending) return
    if (dayPointsLive <= todaysReport.points) return
    const report = dayReport()
    if (!report) return
    void reportStore.upload(report).then(() => setFiled(reportStore.all()))
  }, [todaysReport, sending, dayPointsLive, dayReport])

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

  /**
   * The user's record over the whole time they have used the app, off the
   * same filed days the board reads. Built here with the board rather than
   * beside it, so the number on the profile card and the number beside
   * their name on the board cannot be two different averages.
   */
  const lifetime = useMemo(() => lifetimeFrom(filed), [filed])

  /**
   * The crew ranked by the points they took off this week. Built here,
   * because screens do not compute — and because the user's own numbers
   * have to come off the days they actually filed rather than the sample
   * fortnight, which is a rule worth having in one place.
   */
  const board = useMemo<BoardRow[]>(
    () =>
      leaderboard(
        profileService.crew(),
        filed,
        {
          name: profileService.summary(profile).name,
          initials: profileService.summary(profile).initials,
          streak: streak.days,
          showsStreak: shareStreak,
          // The quests and the bets together: a bet pays what the quest
          // would have paid the friend, so it lands in the same week the
          // board ranks. The crew cannot bet, which makes the user the one
          // person here whose week can go past seventy or below nothing.
          points: pointsWeek.got + betWeek.net,
          outOf: pointsWeek.of,
        },
        today,
      ),
    [betWeek.net, filed, pointsWeek, profile, shareStreak, streak.days, today],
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

  const reactToQuest = useCallback(
    (questId: string, feedback: QuestFeedback) => {
      setRecommender((prev) => {
        const dayBefore = questsForDay(
          questRecommender.rank(selectionState(morning, prev), rankContext),
          today,
        )
        // Read the title while it is still on screen: a reaction can take the
        // quest off the day, and then there is nothing left to look up.
        const onTheDay = dayBefore.find((r) => r.quest.id === questId)
        const title = onTheDay?.quest.title ?? questById(questId)?.title ?? ''

        const next = questRecommender.applyFeedback(prev, questId, feedback)
        const dayAfter = questsForDay(
          questRecommender.rank(selectionState(morning, next), rankContext),
          today,
        )
        const stillOn = dayAfter.some((r) => r.quest.id === questId)
        // Whatever came in to keep the day at ten. Named, because a card
        // appearing out of nowhere is the app moving without saying so.
        const arrived = dayAfter.find(
          (r) => !dayBefore.some((was) => was.quest.id === r.quest.id),
        )

        setLastReaction({
          questId,
          title,
          feedback,
          stillOn,
          replacedBy: stillOn ? null : (arrived?.quest.title ?? null),
          // The quest's own worth, which is also whatever replaced it: a
          // place on the day keeps what it pays whoever is standing in it.
          worth: onTheDay?.quest.worth ?? null,
        })
        return next
      })
    },
    [morning, rankContext, today],
  )

  /**
   * Keeps a photo against a quest. The old one's object URL is released as
   * it goes: the browser holds the image until that happens, and a long
   * session of replaced shots would quietly pile them up.
   */
  const proveQuest = useCallback(
    async (questId: string, file: File) => {
      const quest = questById(questId)
      if (!quest) return

      // The shot already behind this quest is not a repeat of itself:
      // replacing a photo has to stay possible.
      const verdict = await submitForReview(
        quest,
        file,
        acceptedPhotos.filter((a) => a.questId !== questId),
      )
      if (!verdict.approved) return

      const url = URL.createObjectURL(file)
      setQuestProof((prev) => {
        const old = prev[questId]
        if (old) URL.revokeObjectURL(old.url)
        return { ...prev, [questId]: { name: file.name, url, at: Date.now() } }
      })
      setAcceptedPhotos((prev) => [
        ...prev.filter((a) => a.questId !== questId),
        { questId, title: quest.title, hash: verdict.hash },
      ])
      // The photo is what finishes the quest now, so marking it done is part
      // of accepting the photo rather than a tap of its own.
      reactToQuest(questId, 'done')
      // The standing choice lands here rather than on "done": until there is
      // a photo there is nothing that could be shown, and a quest that has
      // already been decided on keeps the user's answer.
      setSharedQuests((prev) =>
        questId in prev ? prev : { ...prev, [questId]: shareByDefault },
      )
    },
    [acceptedPhotos, reactToQuest, shareByDefault, submitForReview],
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
    // And it takes the quest back too. A finished quest is one with a photo
    // behind it; withdraw the photo and there is nothing holding it up.
    setRecommender((prev) => questRecommender.undo(prev, questId))
    setQuestReview((prev) => {
      const next = { ...prev }
      delete next[questId]
      return next
    })
    setAcceptedPhotos((prev) => prev.filter((a) => a.questId !== questId))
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
      dayOffRefusal,
      quests,
      dayQuests,
      dayPoints,
      dayWorth,
      pointsWeek,
      breakers,
      board,
      lifetime,
      bet,
      myBet,
      myBetResult,
      betWeek,
      betRefusal,
      betClock,
      betClockSkipped: skipped,
      placeBet,
      skipToNext,
      crewChallenge,
      crewChallengeDone,
      takeCrewChallenge,
      doneToday,
      sharedQuests,
      toggleQuestShare,
      questProof,
      questReview,
      reviewing,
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
      dayOffRefusal,
      filed,
      quests,
      dayQuests,
      dayPoints,
      dayWorth,
      pointsWeek,
      breakers,
      board,
      lifetime,
      bet,
      myBet,
      myBetResult,
      betWeek,
      betRefusal,
      betClock,
      skipped,
      placeBet,
      skipToNext,
      crewChallenge,
      crewChallengeDone,
      takeCrewChallenge,
      doneToday,
      sharedQuests,
      toggleQuestShare,
      questProof,
      questReview,
      reviewing,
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
