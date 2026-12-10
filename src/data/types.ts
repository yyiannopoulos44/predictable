/**
 * The domain the whole app is written against. Services return these shapes,
 * screens render them, and a real model would have to produce them too.
 */

/** The six slices of a day the model reasons about. */
export type Category =
  | 'sleep'
  | 'study'
  | 'social'
  | 'food'
  | 'movement'
  | 'screen'

export const CATEGORIES: Category[] = [
  'sleep',
  'study',
  'social',
  'food',
  'movement',
  'screen',
]

export const CATEGORY_LABELS: Record<Category, string> = {
  sleep: 'Sleep',
  study: 'Study',
  social: 'Social',
  food: 'Food',
  movement: 'Movement',
  screen: 'Screen',
}

/** A single piece of evidence behind a prediction. */
export type Signal = {
  /** The window the evidence covers, e.g. "Last 14 Tuesdays". */
  label: string
  /** What was observed in that window. */
  detail: string
  /** How hard this pushed the confidence, 0–1. */
  weight: number
}

/**
 * Which profiles a prediction applies to: each key is a question id, and the
 * answer must be one of the listed values. All keys must match. A seed with
 * no requirement fits anybody, and the pool keeps enough of those that every
 * profile can still be given a full day.
 */
export type SeedRequirement = Record<string, string[]>

/**
 * A candidate prediction. The pool holds more than a day needs; the prediction
 * service picks three and fixes the confidence for that date.
 */
/**
 * One option in a follow-up, and what it does. A question asked at check-in
 * has to pay for itself the same way a sign-up question does: `lifts` names
 * the quest tags it raises, and `nudge` is the one line the Quests screen
 * uses to say out loud that it did.
 */
export type FollowUpOption = {
  value: string
  label: string
  lifts: string[]
  nudge: string
}

/**
 * A question held back for the evening. Some things are only worth asking
 * once the day has happened: nobody knows at sign-up why they will skip the
 * gym on Thursday, and asking then is a form question they resent.
 */
export type FollowUp = {
  /** Asked only after this verdict. */
  when: Verdict
  question: string
  options: FollowUpOption[]
}

export type PredictionSeed = {
  id: string
  category: Category
  /** Second person, about today. */
  statement: string
  /** The confidence the model lands on in a typical week, 0–100. */
  baseConfidence: number
  /** One sentence a first-time user can follow. */
  reason: string
  signals: Signal[]
  /** What counts as proving it wrong. */
  defyHint: string
  /** Days this is plausible on. Empty means any day. 0 = Sunday. */
  weekdays: number[]
  /** Who it applies to. Absent means everyone. */
  requires?: SeedRequirement
  /**
   * Built from what this user said about yesterday, rather than drawn from
   * the pool. Preferred while it is still fresh.
   */
  personal?: boolean
  /** Asked at check-in, once the day can answer it. */
  followUp?: FollowUp
}

/** A prediction as issued for a given day. */
export type Prediction = Omit<PredictionSeed, 'baseConfidence' | 'weekdays'> & {
  confidence: number
}

/** What the user said happened. */
export type Verdict = 'hit' | 'defied'

export type CheckIn = Record<string, Verdict>

/** The follow-up answers for today, by prediction id. */
export type FollowUpLog = Record<string, string>

/** How a broken prediction can be backed up. All optional. */
export type ProofKind = 'photo' | 'note' | 'friend'

export type Proof = {
  kind: ProofKind
  /** A line the user wrote, for a note. */
  note?: string
  /** Which crew member vouched, for a confirmation. */
  friendId?: string
  /**
   * The chosen file's name, for a photo. The image itself is never stored:
   * it would not survive a reload and has no business in local storage.
   */
  photoName?: string
}

/** Proof per prediction id. Absent means none was offered. */
export type ProofLog = Record<string, Proof>

/**
 * A photo behind a finished side quest. Unlike a prediction's proof, the
 * picture itself is kept: one nobody can look at proves nothing to anybody,
 * and showing it is the whole point. It lives in the open page and nowhere
 * else — `url` is an object URL, so a reload loses it, and no copy is
 * written to storage or carried into a report.
 */
export type QuestProof = {
  /** The chosen file's name, so the user can see which shot it was. */
  name: string
  /** Object URL, valid for this page view only. */
  url: string
  at: number
}

/**
 * A wild card that was finished, and the day off it buys. One a week at
 * most, keyed by the week it was earned in.
 */
export type WildCardToken = {
  /** The Monday of the week it was earned in. One token per week. */
  week: string
  /** The quest that earned it, so the ledger can say what it took. */
  questId: string
  /** The quest's title at the time. The pool may change under a token. */
  title: string
  earnedAt: number
  /** The day it was spent on, `YYYY-MM-DD`. Absent means unspent. */
  spentOn?: string
}

/**
 * A bet the user actually placed. The one thing about a bet that cannot be
 * derived: everything else — whether it won and what it did to the week — is
 * worked out from this and the day it names, so no number here can drift
 * away from the days behind it.
 *
 * The worth and the chance are stored with the choice on purpose. They are
 * the terms the bet was taken at, and a later build with different crew data
 * or a reweighed pool must not be able to re-price a bet somebody has
 * already placed. The names are stored for the same reason a wild card token
 * keeps its title: the pool may change under it, and a row still has to
 * read.
 */
export type PlacedBet = {
  /** The bet's own id: day, friend and quest. */
  betId: string
  /** The day it was about, `YYYY-MM-DD`. */
  day: string
  memberId: string
  memberName: string
  questId: string
  questTitle: string
  /** Which way the user went. */
  side: 'will' | 'wont'
  /**
   * What the quest paid, written down with the bet. Read them right and it
   * is yours; read them wrong and it comes off you. Stored rather than read
   * off the quest later for the reason a filed day stores its own worths: a
   * later build must not be able to re-price a bet somebody already took.
   */
  worth: number
  /** The chance it was taken against, so the result cannot be re-rolled. */
  chance: number
  placedAt: number
}

/** Quest proof by quest id. Absent means the quest is unbacked. */
export type QuestProofLog = Record<string, QuestProof>

/** A side quest the recommender can surface. */
export type Quest = {
  id: string
  title: string
  blurb: string
  category: Category
  /** Rough minutes it costs. */
  effort: number
  /** How far it breaks the routine, 1–3. */
  disruption: number
  /**
   * What finishing it is worth, 2 to 5, judged one quest at a time rather
   * than read off `disruption`: deleting an app takes five minutes and
   * costs more than half an hour of walking. The tiers still hold the
   * bands — 1 is worth 2 or 3, 2 is worth 3 or 4, 3 is worth 4 or 5 — so
   * a harder quest can never pay less than an easier one.
   *
   * The day's quests are chosen to sum to exactly 10, so this is also what
   * decides how many there are: between two of them and five.
   */
  worth: 2 | 3 | 4 | 5
  tags: string[]
  /** Appeal before anything personal is known, 0–1. */
  baseAppeal: number
  /**
   * Prediction ids this quest helps break. The link is explicit rather than
   * inferred from the category, so it can be checked: every id must name a
   * real seed, and every seed must have something that breaks it.
   */
  breaks: string[]
  /**
   * Who it is possible for, same shape as a prediction's. A quest that costs
   * money has no business being offered to somebody who said they have none.
   */
  requires?: SeedRequirement
  /**
   * Which entries on the user's "never" list this quest would ask them to
   * break. Kept apart from `tags`, which carry weight: these only exclude.
   */
  avoid?: string[]
  /**
   * The mirror of `requires`: any of these answers and the quest is out.
   * `requires` cannot do this job, because an answer the user never gave
   * fails it — which would hide the quest from everybody who skipped the
   * question rather than from the few the answer rules out.
   */
  avoidWhen?: SeedRequirement
}

/** How the user has reacted to a quest. Drives the reordering. */
export type QuestFeedback = 'more' | 'less' | 'done' | 'skipped' | 'liked'

/** Affinity per category, 0–1. */
export type TasteProfile = Record<Category, number>

/* ---------------------------------------------------------------- profile */

export type Gender = 'female' | 'male' | 'nonbinary' | 'unsaid'

/** What the sign-up screen collects. No password: there is no account. */
export type Identity = {
  name: string
  email: string
  /** Null until answered; the field starts empty rather than at zero. */
  age: number | null
  gender: Gender
}

/** How a question is answered. */
export type QuestionKind = 'single' | 'multi' | 'text'

export type QuestionOption = {
  value: string
  label: string
}

export type Question = {
  id: string
  /** The question itself, in the second person. */
  label: string
  /** One line under it, where the question needs framing. */
  hint?: string
  kind: QuestionKind
  options?: QuestionOption[]
  placeholder?: string
  /** Asked only when another answer matches — "what are you studying?". */
  dependsOn?: { id: string; equals: string | string[] }
  /**
   * Dropped when a multi-choice answer contains this value — asking how often
   * someone trains after they said "none of it" is how forms lose people.
   */
  skipWhen?: { id: string; includes: string }
  /**
   * On a multi-choice question, the one option that rules the rest out:
   * picking it clears the others, and picking any other clears it. "None of
   * it" alongside three sports is a contradiction the form should not allow.
   */
  exclusive?: string
  /** Unanswered is fine; the profile still works without it. */
  optional?: boolean
}

/** One screenful of questions. */
export type QuestionStep = {
  id: string
  title: string
  blurb: string
  questions: Question[]
}

/** Answers keyed by question id. `multi` answers hold several values. */
export type Answers = Record<string, string | string[]>

/** Choices about the app rather than about the user. */
export type ProfileSettings = {
  /**
   * Whether a finished quest is shared with the crew without being asked.
   * Off unless the user turns it on: sharing is a decision, not a default.
   */
  shareQuestsByDefault: boolean
  /**
   * Whether the crew see the user's own days in a row. Off unless turned
   * on, for the same reason a quest is: sharing is a decision.
   */
  shareStreak?: boolean
}

/**
 * Everything the user told us. Held in the browser and nowhere else — this is
 * a mockup with no server, and the sign-up screen says so.
 */
/**
 * The onboarding swipes: which of the sample quests the user said were them.
 * Kept apart from `answers` because these are reactions to real quests, not
 * answers to questions, and an empty object means "asked and skipped" — which
 * has to be distinguishable from never having been asked.
 */
export type ColdStart = Record<string, 'more' | 'less'>

/**
 * What the user said about themselves before the model said anything. Kept so
 * the app can put the two numbers side by side, which is the whole argument:
 * you are more predictable than you think.
 */
export type SelfGuess = {
  /** The user's own estimate of their predictability, 0–100. */
  predictability: number
  /** One thing they say they will certainly do. Free text, may be empty. */
  ownCall: string
}

export type UserProfile = {
  identity: Identity
  answers: Answers
  /** Epoch ms. Stands in for "member since". */
  createdAt: number
  /** Absent on profiles written before settings existed. */
  settings?: ProfileSettings
  /** Absent until the swipe step has been through, empty if it was skipped. */
  coldStart?: ColdStart
  /** Absent until the user has been asked to guess, before any prediction. */
  guess?: SelfGuess
}

/* ------------------------------------------------------- the daily report */

/** One of the day's three, as it goes into the report. */
export type ReportedPrediction = {
  id: string
  category: Category
  statement: string
  confidence: number
  verdict: Verdict
  /**
   * What was offered to back a break up — the kind only. A photo's name and
   * a written note are the user's, and have no business leaving the device.
   */
  proof?: ProofKind
  /** The question the evening asked about this one, and what was said. */
  followUp?: { question: string; answer: string }
}

/** A quest as the day left it. */
export type ReportedQuest = {
  id: string
  title: string
  category: Category
  /**
   * What it paid that day, 2 to 5. Written down with the day rather than
   * looked up later, so a filed day keeps the terms it was lived under even
   * if the pool is reweighed afterwards — the same reason a placed bet
   * carries what its own quest was worth.
   */
  worth: number
  /** Whether it was one of the day's own quests, or only near them. */
  ofTheDay: boolean
  /** What the user did about it. Absent means it sat there, unanswered. */
  reaction?: QuestFeedback
  /** Whether the crew were shown it. */
  shared: boolean
}

/**
 * Everything the day amounted to, in one object. This is what gets filed:
 * the report is the unit the profile is built from, one a day, and it is
 * deliberately more than the user is shown back.
 */
export type DailyReport = {
  /** Local calendar day, `YYYY-MM-DD`. One report per day, no more. */
  day: string
  filedAt: number
  predictability: number
  /** What the day's quests paid, out of `outOf`. */
  points: number
  /** What the day was worth in full: ten, unless the pool could not make it. */
  outOf: number
  defied: number
  total: number
  /** What the user guessed about themselves, if they were ever asked. */
  guessed?: number
  predictions: ReportedPrediction[]
  quests: ReportedQuest[]
  /** Which parts of the day it touched. What the built-up profile reads. */
  categories: Category[]
}

/* ------------------------------------------------------------------- stats */

export type User = {
  name: string
  handle: string
  joinedDaysAgo: number
  /** Share of all predictions defied so far, 0–1. */
  defyRate: number
  taste: TasteProfile
  /** Affinity per quest tag, 0–1. Starts neutral at 0.5. */
  tagAffinity: Record<string, number>
}

export type CrewMember = {
  id: string
  name: string
  initials: string
  /** A line of flavour under the name. Never a score. */
  status: string
  /**
   * The quests this person chose to show. A subset of `lovedQuests`: the
   * recommender knows what they did, the Crew screen only shows what they
   * decided to share.
   */
  sharedQuests: string[]
  /**
   * The parts of the day this person's own routine revolves around. Used to
   * decide whether they count as "someone like you" — the recommender only
   * says that when the categories actually overlap.
   */
  routine: Category[]
  /** Quests they got on with. The quiet half of the recommender. */
  lovedQuests: string[]
  /**
   * Their own days in a row. Zero means they had one and lost it, which is
   * a thing the crew screen is allowed to show: it is not a score, and
   * nothing is ever ordered by it.
   */
  streak: number
  /** Whether they chose to show that number. Theirs to decide, like a quest. */
  sharesStreak: boolean
  /**
   * Their mean predictability, 0–100. Unlike the streak this one has no
   * switch: it is what the leaderboard ranks, and a score people can hide is
   * not a ranking. Lower is better — the board puts the hardest person to
   * read at the top.
   */
  predictability: number
  /** How many days that average is over, so the weight behind it is visible. */
  daysTracked: number
}

/**
 * One finished day. Stored as an offset rather than a date so the sample data
 * never goes stale.
 */
export type DayRecord = {
  daysAgo: number
  defied: number
  total: number
  /** The model's mean confidence that day, 0–100. */
  avgConfidence: number
  /** Which parts of the day it guessed about. Drives the variety measures. */
  categories: Category[]
}

/**
 * Something worth doing, as opposed to something worth repeating. Whether one
 * is earned is worked out in the services, never stored here.
 */
export type Achievement = {
  id: string
  title: string
  /** What it takes, in the user's words. */
  detail: string
}

/** A pattern the model believes it has found. Shown on the You screen. */
export type Insight = {
  id: string
  category: Category
  label: string
  detail: string
  /** How settled the pattern is, 0–1. */
  strength: number
  /** Who it applies to, same shape as a prediction's. Absent means everyone. */
  requires?: SeedRequirement
}
