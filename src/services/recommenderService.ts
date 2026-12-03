import {
  CATEGORIES,
  QUESTS,
  type Prediction,
  type Quest,
  type QuestFeedback,
} from '../data'
import { deriveTagAffinity, deriveTaste } from './profileBuilder'
import { clamp } from './random'
import type { QuestRecommender, RankedQuest, RecommenderState } from './types'

/** Below this the ranking is not really recommending the quest at all. */
const LOW_MATCH = 0.42

/** What a quest that breaks one of today's predictions is worth, at most. */
const BREAKS_BONUS = 0.2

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
}

/** How a reaction moves the underlying profile. */
const LEARNING: Record<QuestFeedback, { category: number; tag: number }> = {
  more: { category: 0.12, tag: 0.1 },
  less: { category: -0.15, tag: -0.12 },
  done: { category: 0.06, tag: 0.05 },
  skipped: { category: -0.04, tag: -0.03 },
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
): string {
  const reaction = state.feedback[quest.id]
  if (reaction === 'done') return 'You already did this one today.'
  if (reaction === 'more') return 'You asked for more like this.'
  if (reaction === 'less') return 'You asked for fewer like this.'
  if (reaction === 'skipped') return 'You skipped this, so it dropped back.'

  // Down here nothing in the profile is actually arguing for it; saying it
  // suits you would be a lie the user can check against the ranking.
  if (score < LOW_MATCH)
    return 'Furthest from your usual — here if you want a jolt.'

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
    return {
      taste: deriveTaste(profile),
      tagAffinity: deriveTagAffinity(profile),
      feedback: {},
      doneAt: {},
    }
  },

  rank(state, context) {
    const ranked: RankedQuest[] = QUESTS.map((quest) => {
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

      const reaction = state.feedback[quest.id]
      const score = clamp(
        base + aimed + (reaction ? FEEDBACK_SHIFT[reaction] : 0),
      )

      return {
        quest,
        score,
        why: explain(quest, state, parts, score),
        breaksToday: target,
      }
    })

    // Ties broken by id so the order never wobbles between renders.
    return ranked.sort(
      (a, b) => b.score - a.score || a.quest.id.localeCompare(b.quest.id),
    )
  },

  applyFeedback(state, questId, feedback, at = Date.now()) {
    const quest = QUESTS.find((q) => q.id === questId)
    if (!quest) return state

    const move = LEARNING[feedback]
    const taste = { ...state.taste }
    taste[quest.category] = clamp(taste[quest.category] + move.category)

    const tagAffinity = { ...state.tagAffinity }
    for (const tag of quest.tags) {
      tagAffinity[tag] = clamp((tagAffinity[tag] ?? 0.5) + move.tag)
    }

    const doneAt =
      feedback === 'done'
        ? { ...state.doneAt, [questId]: at }
        : state.doneAt

    return {
      taste,
      tagAffinity,
      feedback: { ...state.feedback, [questId]: feedback },
      doneAt,
    }
  },
}

/**
 * The best quest on offer for breaking one particular prediction, so a
 * prediction card can suggest one without searching the list itself.
 */
export function questForPrediction(
  ranked: RankedQuest[],
  predictionId: string,
): RankedQuest | null {
  return (
    ranked.find((r) => r.quest.breaks.includes(predictionId)) ?? null
  )
}

/** Exposed for the You screen: which categories the profile leans on now. */
export function tasteBreakdown(state: RecommenderState) {
  return CATEGORIES.map((category) => ({
    category,
    value: state.taste[category] ?? 0.5,
  })).sort((a, b) => b.value - a.value)
}
