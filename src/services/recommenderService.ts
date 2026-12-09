import {
  CATEGORIES,
  QUESTS,
  type Category,
  type CrewMember,
  type Prediction,
  type DailyReport,
  type Quest,
  type QuestFeedback,
  type ColdStart,
  type SeedRequirement,
  type UserProfile,
} from '../data'
import {
  deriveTagAffinity,
  deriveTaste,
  fillTemplate,
  fitsProfile,
} from './profileBuilder'
import { clamp, dayKey, makeRandom } from './random'
import type {
  QuestRecommender,
  RankContext,
  RankedQuest,
  RecommenderState,
} from './types'

/** Below this the ranking is not really recommending the quest at all. */
const LOW_MATCH = 0.42

/** What a quest that breaks one of today's predictions is worth, at most. */
const BREAKS_BONUS = 0.2

/** How many of the top places must come from different categories. */
const DIVERSE_HEAD = 3

/** How many like-minded people it takes before we say so out loud. */
const PEERS_NEEDED = 2

/**
 * Crew whose routine overlaps the user's two strongest categories. The phrase
 * "people with a routine like yours" is a claim, so it is only made about
 * people who actually match.
 */
function peersLike(
  state: RecommenderState,
  crew: CrewMember[] = [],
): CrewMember[] {
  const mine = new Set(
    tasteBreakdown(state)
      .slice(0, 2)
      .map((t) => t.category),
  )
  return crew.filter((member) => member.routine.some((c) => mine.has(c)))
}

const DAY_MS = 24 * 60 * 60 * 1000

/** How long a finished quest stays out of the list. */
const COOLDOWN_DAYS = 7
const COOLDOWN_MS = COOLDOWN_DAYS * DAY_MS

/**
 * How long a liked quest stays away before it comes back. Three at the
 * earliest, because "tomorrow" is the thing this replaces — a reminder you
 * can predict is just a to-do list. Ten at the latest, past which it has been
 * forgotten.
 */
const LIKED_MIN_DAYS = 3
const LIKED_MAX_DAYS = 10

/** What a returning like is worth, so it lands near the top on its day. */
const LIKED_RETURN_BONUS = 0.3

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/**
 * The day a liked quest comes back, seeded from the quest and the day it was
 * liked: fixed once chosen, and different per quest, so two likes on the same
 * day do not return together.
 */
export function likedReturnDay(questId: string, likedAt: number): number {
  const liked = new Date(likedAt)
  const rand = makeRandom(`liked-${questId}-${dayKey(liked)}`)
  const span = LIKED_MAX_DAYS - LIKED_MIN_DAYS + 1
  const gap = LIKED_MIN_DAYS + Math.floor(rand() * span)
  return startOfDay(liked) + gap * DAY_MS
}

/** True once a liked quest's day has come and it has not been acted on. */
function isReturningLike(
  quest: Quest,
  state: RecommenderState,
  context: RankContext,
): boolean {
  if (state.feedback[quest.id] !== 'liked') return false
  const likedAt = state.likedAt[quest.id]
  if (likedAt === undefined) return false
  return startOfDay(context.today) >= likedReturnDay(quest.id, likedAt)
}

/** The "never" list, as an array whatever shape the answer was stored in. */
function neverList(profile: UserProfile | null | undefined): string[] {
  const answer = profile?.answers['neverDo']
  return Array.isArray(answer) ? answer : answer ? [answer] : []
}

/**
 * Whether a quest is possible for this person at all — what they can afford
 * and what they said is off the table. Shared with the cold-start deck, which
 * has no business asking about a quest it would never offer.
 */
export function isPossibleFor(
  quest: Quest,
  profile: UserProfile | null | undefined,
): boolean {
  if (!fitsProfile(quest.requires, profile ?? null)) return false
  if (matchesAny(quest.avoidWhen, profile)) return false
  const never = neverList(profile)
  return !quest.avoid?.some((tag) => never.includes(tag))
}

/**
 * True when the profile answers any of these questions with one of the listed
 * values. Used for ruling out, so a missing answer is a pass: somebody who
 * skipped the shifts question is not working evenings as far as we know.
 */
function matchesAny(
  requirement: SeedRequirement | undefined,
  profile: UserProfile | null | undefined,
): boolean {
  if (!requirement || !profile) return false
  for (const [questionId, listed] of Object.entries(requirement)) {
    const answer = profile.answers[questionId]
    const values = Array.isArray(answer) ? answer : answer ? [answer] : []
    if (values.some((v) => listed.includes(v))) return true
  }
  return false
}

/** A copy of a quest with the user's own words filled into its text. */
function personalise(quest: Quest, profile: UserProfile | null): Quest {
  const title = fillTemplate(quest.title, profile)
  const blurb = fillTemplate(quest.blurb, profile)
  if (title === quest.title && blurb === quest.blurb) return quest
  return { ...quest, title, blurb }
}

/**
 * Whether a quest belongs in the list at all. Two of the three variety rules
 * live here, because a quest the user has turned down should not be ranked
 * low — it should be gone.
 *
 */
/**
 * Three of the four rules the day's list is filtered by: what the user has
 * turned down, what their profile rules out, and a like that is still
 * asleep. All three are answers the user gave, which is why they hold for
 * anything that draws on the pool.
 *
 * The fourth rule — the week's rest after finishing something — is not here
 * on purpose. It is about the user's own day being a repeat, so it belongs
 * to the daily list and not to the things that outlast a day.
 */
export function isOpenTo(
  quest: Quest,
  state: RecommenderState,
  context: RankContext,
): boolean {
  // "Fewer like this" is an answer, not a nudge down the page.
  if (state.feedback[quest.id] === 'less') return false

  // What the user cannot afford and what they said is off the table. The
  // second is the same reasoning as "fewer like this": they answered, so the
  // quest goes, rather than ranking low.
  if (!isPossibleFor(quest, context.profile)) return false

  // A liked quest is away until its day comes round.
  if (state.feedback[quest.id] === 'liked') {
    const likedAt = state.likedAt[quest.id]
    if (
      likedAt !== undefined &&
      startOfDay(context.today) < likedReturnDay(quest.id, likedAt)
    )
      return false
  }

  return true
}

/** The whole pool as it stands for this user today, in pool order. */
export const stillOpenTo = (
  state: RecommenderState,
  context: RankContext,
): Quest[] => QUESTS.filter((quest) => isOpenTo(quest, state, context))

function isAvailable(
  quest: Quest,
  state: RecommenderState,
  context: RankContext,
): boolean {
  if (!isOpenTo(quest, state, context)) return false

  // And the fourth: a finished quest rests, so tomorrow is not a repeat of
  // today. This one is the day's own rule.
  const finished = state.doneAt[quest.id]
  return finished === undefined || finished + COOLDOWN_MS <= context.today.getTime()
}

/**
 * Forces the first few places to span categories. Three sleep quests at the
 * top is a correct ranking and a useless screen.
 */
function diversifyHead(ranked: RankedQuest[]): RankedQuest[] {
  const head: RankedQuest[] = []
  const used = new Set<Category>()
  const rest = [...ranked]

  while (head.length < DIVERSE_HEAD && rest.length > 0) {
    let index = rest.findIndex((r) => !used.has(r.quest.category))
    // Fewer categories left than places: fall back to plain score order.
    if (index === -1) index = 0
    const [picked] = rest.splice(index, 1)
    head.push(picked)
    used.add(picked.quest.category)
  }

  return [...head, ...rest]
}

/** What each half of the score is worth. They sum to 1. */
const WEIGHTS = {
  appeal: 0.28,
  category: 0.3,
  tags: 0.27,
  comfort: 0.15,
}

/** How a reaction shifts the ranking directly, before any learning. */
const FEEDBACK_SHIFT: Record<QuestFeedback, number> = {
  more: 0.22,
  less: -0.4,
  done: -0.6, // Already done today; make room for something else.
  skipped: -0.14,
  liked: 0, // The lift comes from the return bonus, on its day only.
}

/**
 * How far an answer at check-in moves a tag. Bigger than a reaction to one
 * quest: the user has just told us something about the whole evening, not
 * about a single suggestion.
 */
const FOLLOW_UP_LIFT = 0.18

/** How a reaction moves the underlying profile. */
const LEARNING: Record<QuestFeedback, { category: number; tag: number }> = {
  more: { category: 0.12, tag: 0.1 },
  less: { category: -0.15, tag: -0.12 },
  done: { category: 0.06, tag: 0.05 },
  skipped: { category: -0.04, tag: -0.03 },
  // Liking one quest says "I want this", not "I want more like this", so it
  // moves the profile less than the button that says the latter.
  liked: { category: 0.05, tag: 0.04 },
}

/**
 * Moves taste and tag affinity the way a reaction does, and nothing else.
 * `applyFeedback` builds on this; the cold-start deck uses it on its own,
 * because a swipe on the way in is a taste sample, not a rejection of a
 * suggestion — ten quests must not vanish before the user has seen the app.
 */
export function learnFrom(
  state: RecommenderState,
  quest: Quest,
  feedback: QuestFeedback,
): RecommenderState {
  const move = LEARNING[feedback]
  const taste = { ...state.taste }
  taste[quest.category] = clamp(taste[quest.category] + move.category)

  const tagAffinity = { ...state.tagAffinity }
  for (const tag of quest.tags) {
    tagAffinity[tag] = clamp((tagAffinity[tag] ?? 0.5) + move.tag)
  }

  return { ...state, taste, tagAffinity }
}

/** Every swipe from the deck, folded into a starting state. */
function applySwipes(
  state: RecommenderState,
  swipes: ColdStart | undefined,
): RecommenderState {
  if (!swipes) return state
  let next = state
  for (const [questId, feedback] of Object.entries(swipes)) {
    const quest = QUESTS.find((q) => q.id === questId)
    if (quest) next = learnFrom(next, quest, feedback)
  }
  return next
}

/* ------------------------------------------- what the filed days add up to */

/**
 * How far back the reports are read. Past three weeks a day says more about
 * who the user was last month than about who they are now, and a profile
 * that cannot forget is a profile that cannot be surprised.
 */
const REPORT_WINDOW_DAYS = 21

/**
 * The most the whole history may move one number. Uncapped, three weeks of
 * the same quiet signal pin a category at 0 or 1 and the ranking loses the
 * ability to change its mind. It is also what keeps the filed days from
 * drowning out what the user actually answered.
 */
const REPORT_CAP = 0.18

/**
 * A quest the model put in front of the user, on a day they filed, that they
 * never touched. Smaller than any reaction, because silence is weak
 * evidence — but it is the one signal only the report carries, since the app
 * never asked the question out loud.
 */
const DECLINED = { category: -0.03, tag: -0.025 }

/**
 * Sending a quest to somebody is the most a user ever does with one: they
 * did it and then put their name to it. It is added on top of the reaction,
 * not instead of it.
 */
const SHARED = { category: 0.08, tag: 0.07 }

/** A stored day stamp back into a local date. `new Date(s)` would read UTC. */
function parseDay(stamp: string): Date | null {
  const [year, month, day] = stamp.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

/** 1 for today, falling to 0 at the edge of the window. */
function recencyOf(stamp: string, now: Date): number {
  const day = parseDay(stamp)
  if (!day) return 0
  const daysAgo = (startOfDay(now) - startOfDay(day)) / DAY_MS
  if (daysAgo < 0) return 1
  return clamp(1 - daysAgo / REPORT_WINDOW_DAYS)
}

const capped = (total: number) =>
  Math.max(-REPORT_CAP, Math.min(REPORT_CAP, total))

/**
 * Every day already filed, folded into the state the day starts from. This
 * is the whole point of collecting the reports: a reaction the user gave on
 * Tuesday is gone by Wednesday unless something carries it, and the report
 * is the only thing that outlives the session.
 *
 * Read once, where the state is built. During the day the reactions reach
 * the state as they happen, so folding today's report in on top of them
 * would count the same tap twice.
 */
export function learnedFrom(
  state: RecommenderState,
  reports: DailyReport[],
  now: Date = new Date(),
): RecommenderState {
  if (reports.length === 0) return state

  const byCategory = new Map<Category, number>()
  const byTag = new Map<string, number>()

  for (const report of reports) {
    const weight = recencyOf(report.day, now)
    if (weight <= 0) continue

    for (const reported of report.quests) {
      const quest = QUESTS.find((q) => q.id === reported.id)
      if (!quest) continue

      // No reaction on a day that was filed means it was offered and left
      // alone, which is the signal the live state never had.
      const move = reported.reaction ? LEARNING[reported.reaction] : DECLINED
      let category = move.category
      let tag = move.tag
      if (reported.shared) {
        category += SHARED.category
        tag += SHARED.tag
      }

      byCategory.set(
        quest.category,
        (byCategory.get(quest.category) ?? 0) + category * weight,
      )
      for (const name of quest.tags) {
        byTag.set(name, (byTag.get(name) ?? 0) + tag * weight)
      }
    }
  }

  const taste = { ...state.taste }
  for (const [category, total] of byCategory) {
    taste[category] = clamp(taste[category] + capped(total))
  }

  const tagAffinity = { ...state.tagAffinity }
  for (const [name, total] of byTag) {
    tagAffinity[name] = clamp((tagAffinity[name] ?? 0.5) + capped(total))
  }

  return { ...state, taste, tagAffinity }
}

/**
 * The prediction from today this quest is best aimed at: the one it breaks
 * that the model is surest about, since that is the one worth most to break.
 */
function bestTarget(
  quest: Quest,
  predictions: Prediction[],
): Prediction | undefined {
  return predictions
    .filter((p) => quest.breaks.includes(p.id))
    .sort((a, b) => b.confidence - a.confidence)[0]
}

const meanTagAffinity = (quest: Quest, affinity: Record<string, number>) =>
  quest.tags.reduce((sum, t) => sum + (affinity[t] ?? 0.5), 0) /
  Math.max(1, quest.tags.length)

/** 1 for an easy quest, 0 for the most disruptive. */
const comfort = (quest: Quest) => 1 - (quest.disruption - 1) / 2

/**
 * The single strongest reason this quest is where it is. One honest sentence
 * beats a list of weights the user will not read.
 */
function explain(
  quest: Quest,
  state: RecommenderState,
  parts: { appeal: number; category: number; tags: number; comfort: number },
  score: number,
  likedByPeers: number,
): string {
  const reaction = state.feedback[quest.id]
  if (reaction === 'more') return 'You asked for more like this.'
  if (reaction === 'skipped') return 'You skipped this, so it dropped back.'

  // Down here nothing in the profile is actually arguing for it; saying it
  // suits you would be a lie the user can check against the ranking.
  if (score < LOW_MATCH)
    return 'Furthest from your usual — here if you want a jolt.'

  // The crew's own choices are a real signal, and a stronger one than any of
  // the weights below, so it gets said first when there is enough of it.
  if (likedByPeers >= PEERS_NEEDED)
    return 'People with a routine like yours loved this.'

  // Compare what each part actually contributed, not its raw value: comfort
  // is a flat 1 for every easy quest, so unweighted it would always win and
  // half the list would carry the same sentence.
  const contribution = {
    appeal: WEIGHTS.appeal * parts.appeal,
    category: WEIGHTS.category * parts.category,
    tags: WEIGHTS.tags * parts.tags,
    comfort: WEIGHTS.comfort * parts.comfort,
  }
  const top = (['appeal', 'category', 'tags', 'comfort'] as const).reduce(
    (a, b) => (contribution[a] >= contribution[b] ? a : b),
  )

  if (top === 'category') return `You tend to go for ${quest.category} ones.`
  if (top === 'comfort')
    return quest.disruption === 1
      ? 'Small enough that you will actually do it.'
      : 'A real change of plan, and you have been up for those.'
  if (top === 'appeal')
    return quest.baseAppeal >= 0.6
      ? 'This one works for almost everybody.'
      : 'No strong signal either way — call it a coin toss.'
  const strongest = [...quest.tags].sort(
    (a, b) => (state.tagAffinity[b] ?? 0.5) - (state.tagAffinity[a] ?? 0.5),
  )[0]
  return `Because "${strongest}" keeps working for you.`
}

export const questRecommender: QuestRecommender = {
  initialState(profile) {
    const start: RecommenderState = {
      taste: deriveTaste(profile),
      tagAffinity: deriveTagAffinity(profile),
      feedback: {},
      doneAt: {},
      likedAt: {},
    }
    return applySwipes(start, profile?.coldStart)
  },

  rank(state, context) {
    const peers = peersLike(state, context.crew)

    const ranked: RankedQuest[] = QUESTS.filter((quest) =>
      isAvailable(quest, state, context),
    )
      .map((quest) => personalise(quest, context.profile ?? null))
      .map((quest) => {
        const likedByPeers = peers.filter((p) =>
          p.lovedQuests.includes(quest.id),
        ).length
        const parts = {
          appeal: quest.baseAppeal,
          category: state.taste[quest.category] ?? 0.5,
          tags: meanTagAffinity(quest, state.tagAffinity),
          comfort: comfort(quest),
        }
        const base =
          WEIGHTS.appeal * parts.appeal +
          WEIGHTS.category * parts.category +
          WEIGHTS.tags * parts.tags +
          WEIGHTS.comfort * parts.comfort

        // A quest aimed at one of today's three is worth more than one aimed at
        // nothing in particular, and the surer the guess the more it is worth.
        const target = bestTarget(quest, context.predictions)
        const aimed = target ? BREAKS_BONUS * (target.confidence / 100) : 0

        // A like that has come round lands near the top on its day, and keeps
        // that place until the user does something about it.
        const returning = isReturningLike(quest, state, context)

        const reaction = state.feedback[quest.id]
        const score = clamp(
          base +
            aimed +
            (returning ? LIKED_RETURN_BONUS : 0) +
            (reaction ? FEEDBACK_SHIFT[reaction] : 0),
        )

        return {
          quest,
          score,
          why: returning
            ? 'You liked this a few days ago. Here it is again.'
            : explain(quest, state, parts, score, likedByPeers),
          breaksToday: target,
          likedByPeers,
        }
      })

    // Ties broken by id so the order never wobbles between renders.
    ranked.sort(
      (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
    )
    return diversifyHead(ranked)
  },

  liftTags(state, tags, by = FOLLOW_UP_LIFT) {
    if (tags.length === 0) return state
    const tagAffinity = { ...state.tagAffinity }
    for (const tag of tags) {
      tagAffinity[tag] = clamp((tagAffinity[tag] ?? 0.5) + by)
    }
    return { ...state, tagAffinity }
  },

  applyFeedback(state, questId, feedback, at = Date.now()) {
    const quest = QUESTS.find((q) => q.id === questId)
    if (!quest) return state

    const { taste, tagAffinity } = learnFrom(state, quest, feedback)

    const doneAt =
      feedback === 'done'
        ? { ...state.doneAt, [questId]: at }
        : state.doneAt

    const likedAt =
      feedback === 'liked'
        ? { ...state.likedAt, [questId]: at }
        : state.likedAt

    return {
      taste,
      tagAffinity,
      feedback: { ...state.feedback, [questId]: feedback },
      doneAt,
      likedAt,
    }
  },

  undo(state, questId) {
    if (state.feedback[questId] === undefined) return state

    const feedback = { ...state.feedback }
    const doneAt = { ...state.doneAt }
    const likedAt = { ...state.likedAt }
    delete feedback[questId]
    delete doneAt[questId]
    delete likedAt[questId]

    // Taste and tag affinity are left where they are. What the user learned
    // about themselves by reacting is not undone by withdrawing the claim,
    // and unpicking one move out of a running average would mean keeping a
    // ledger of every nudge for the one case that takes one back.
    return { ...state, feedback, doneAt, likedAt }
  },
}

/** One quest by its id, for a caller holding an id and nothing else. */
export const questById = (id: string): Quest | undefined =>
  QUESTS.find((q) => q.id === id)

/**
 * The best quest on offer for breaking one particular prediction, so a
 * prediction card can suggest one without searching the list itself.
 */
export function questForPrediction(
  ranked: RankedQuest[],
  predictionId: string,
): RankedQuest | null {
  return ranked.find((r) => r.quest.breaks.includes(predictionId)) ?? null
}

/**
 * Quests finished on a given day. Resting keeps them out of the suggestions;
 * it should not make them invisible, or there is nowhere to decide whether to
 * share one.
 */
export function questsDoneOn(state: RecommenderState, date: Date): Quest[] {
  const key = dayKey(date)
  return QUESTS.filter((quest) => {
    const at = state.doneAt[quest.id]
    return at !== undefined && dayKey(new Date(at)) === key
  })
}

/** Exposed for the You screen: which categories the profile leans on now. */
export function tasteBreakdown(state: RecommenderState) {
  return CATEGORIES.map((category) => ({
    category,
    value: state.taste[category] ?? 0.5,
  })).sort((a, b) => b.value - a.value)
}
