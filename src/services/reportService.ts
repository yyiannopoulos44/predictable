import {
  CATEGORY_LABELS,
  type Category,
  type DailyReport,
  type FollowUpLog,
  type Prediction,
  type ProofLog,
  type Quest,
  type QuestFeedback,
  type ReportedPrediction,
  type ReportedQuest,
  type SelfGuess,
} from '../data'
import type { DayScore, RankedQuest } from './types'

/** How many of the day's suggestions the report carries. */
const QUESTS_REPORTED = 8

/** The local calendar day, which is the one the user lived. */
export function dayStamp(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export type ReportInput = {
  today: Date
  score: DayScore
  predictions: Prediction[]
  proof: ProofLog
  followUps: FollowUpLog
  quests: RankedQuest[]
  doneToday: Quest[]
  questFeedback: Record<string, QuestFeedback>
  sharedQuests: Record<string, boolean>
  guess?: SelfGuess
}

/**
 * The day, gathered into the thing that gets filed. Everything here is
 * already on the user's device: the report is a collection, not a new
 * measurement, and nothing is inferred that the app did not already show.
 *
 * What it deliberately leaves behind: the text of a written note and the
 * name of a photo. The *kind* of proof is a fact about the day; what the
 * user wrote is theirs.
 */
export function collectReport(input: ReportInput): DailyReport {
  const predictions: ReportedPrediction[] = input.score.lines.map((line) => {
    const answer = input.followUps[line.prediction.id]
    const followUp = line.prediction.followUp
    const chosen = followUp?.options.find((o) => o.value === answer)
    return {
      id: line.prediction.id,
      category: line.prediction.category,
      statement: line.prediction.statement,
      confidence: line.prediction.confidence,
      verdict: line.verdict,
      points: line.points,
      ...(input.proof[line.prediction.id]
        ? { proof: input.proof[line.prediction.id]!.kind }
        : {}),
      ...(followUp && chosen
        ? { followUp: { question: followUp.question, answer: chosen.label } }
        : {}),
    }
  })

  // Everything the day finished, plus what was near the top and left alone.
  // What somebody ignored is as much a signal as what they did.
  const offered = input.quests.slice(0, QUESTS_REPORTED).map((r) => r.quest)
  const seen = new Map<string, Quest>()
  for (const quest of [...input.doneToday, ...offered]) seen.set(quest.id, quest)

  const quests: ReportedQuest[] = [...seen.values()].map((quest) => ({
    id: quest.id,
    title: quest.title,
    category: quest.category,
    ...(input.questFeedback[quest.id]
      ? { reaction: input.questFeedback[quest.id] }
      : {}),
    shared: input.sharedQuests[quest.id] === true,
  }))

  const categories = [
    ...new Set([
      ...predictions.map((p) => p.category),
      ...input.doneToday.map((q) => q.category),
    ]),
  ]

  return {
    day: dayStamp(input.today),
    filedAt: Date.now(),
    predictability: input.score.predictability,
    points: input.score.points,
    defied: input.score.defied,
    total: input.score.total,
    ...(input.guess ? { guessed: input.guess.predictability } : {}),
    predictions,
    quests,
    categories,
  }
}

/* --------------------------------------------------- the shareable version */

export type Highlight = { label: string; value: string }

/**
 * The handful of things worth putting on a card somebody would actually
 * post. The report itself is long and private; this is the part the user
 * gets to hold up, and it is chosen for being interesting rather than for
 * being complete.
 */
export type ReportCard = {
  day: string
  /** The big number. */
  predictability: number
  verdict: string
  /** The one line under the number. */
  line: string
  highlights: Highlight[]
  /** The break worth bragging about, if there was one. */
  bestBreak?: string
  /** What the user did, in their own list. */
  did: string[]
}

export function reportCard(report: DailyReport, verdict: string): ReportCard {
  const breaks = report.predictions
    .filter((p) => p.verdict === 'defied')
    .sort((a, b) => b.confidence - a.confidence)

  const done = report.quests.filter((q) => q.reaction === 'done')

  const highlights: Highlight[] = [
    { label: 'Proved wrong', value: `${report.defied} of ${report.total}` },
    { label: 'Points', value: `${report.points}` },
  ]
  if (done.length > 0)
    highlights.push({ label: 'Side quests', value: `${done.length} done` })
  if (report.guessed !== undefined)
    highlights.push({ label: 'You guessed', value: `${report.guessed}%` })

  // The categories the day actually touched, so the card says something
  // about this day rather than about the app.
  const where = report.categories
    .slice(0, 3)
    .map((c) => CATEGORY_LABELS[c as Category])
    .join(' · ')

  return {
    day: report.day,
    predictability: report.predictability,
    verdict,
    line:
      report.defied === 0
        ? 'It called every single one.'
        : report.defied === report.total
          ? 'It got nothing right today.'
          : `${report.defied} of its ${report.total} guesses went wrong.`,
    highlights,
    ...(breaks[0]
      ? { bestBreak: `${breaks[0].statement} — it was ${breaks[0].confidence}% sure.` }
      : {}),
    did: done.length > 0 ? done.map((q) => q.title) : where ? [where] : [],
  }
}
