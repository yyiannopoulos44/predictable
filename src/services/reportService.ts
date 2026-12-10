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
import { verdictFor } from './predictionService'
import { dayRange, longDay, longWeekday, shortWeekday } from './story'

/**
 * A statement with its full stop taken off, so a clause can be joined to it.
 * Prediction statements are authored as sentences, which left the best break
 * on the card reading "…two minutes of waking. — it was 95% sure."
 */
const sentence = (text: string) => text.replace(/\.\s*$/, '')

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
  /** The day's own quests: the ones that were worth something. */
  dayQuests: RankedQuest[]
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
      ...(input.proof[line.prediction.id]
        ? { proof: input.proof[line.prediction.id]!.kind }
        : {}),
      ...(followUp && chosen
        ? { followUp: { question: followUp.question, answer: chosen.label } }
        : {}),
    }
  })

  // The day's own quests, plus anything else finished today. What somebody
  // ignored is as much a signal as what they did, so a day's quest is in
  // here whether or not it was touched.
  const ofTheDay = new Set(input.dayQuests.map((r) => r.quest.id))
  const seen = new Map<string, Quest>()
  for (const quest of [
    ...input.dayQuests.map((r) => r.quest),
    ...input.doneToday,
  ]) {
    seen.set(quest.id, quest)
  }

  const quests: ReportedQuest[] = [...seen.values()].map((quest) => ({
    id: quest.id,
    title: quest.title,
    category: quest.category,
    worth: quest.worth,
    ofTheDay: ofTheDay.has(quest.id),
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
    // What the day's quests paid. Worked out here from what is written
    // down, rather than passed in, so the filed day and the number on it
    // can never tell different stories.
    points: quests
      .filter((quest) => quest.ofTheDay && quest.reaction === 'done')
      .reduce((sum, quest) => sum + quest.worth, 0),
    outOf: quests
      .filter((quest) => quest.ofTheDay)
      .reduce((sum, quest) => sum + quest.worth, 0),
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
/** One day of a week, as a bar on the week's card. */
export type StoryBar = {
  label: string
  /** 0–100. Zero on a day nobody filed, which `filed` tells apart. */
  value: number
  filed: boolean
}

export type ReportCard = {
  /** The last day the card covers. Keys the file name. */
  day: string
  /** The date line, already written out: neither renderer formats dates. */
  when: string
  /** What the card is of. The wording on it follows. */
  period: 'day' | 'week'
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
  /** Seven days, oldest first. Only a week's card has them. */
  bars?: StoryBar[]
}

export function reportCard(report: DailyReport, verdict: string): ReportCard {
  const breaks = report.predictions
    .filter((p) => p.verdict === 'defied')
    .sort((a, b) => b.confidence - a.confidence)

  const done = report.quests.filter((q) => q.reaction === 'done')

  const highlights: Highlight[] = [
    { label: 'Proved wrong', value: `${report.defied} of ${report.total}` },
    { label: 'Points', value: `${report.points} of ${report.outOf}` },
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
    when: longDay(report.day),
    period: 'day',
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
      ? { bestBreak: `${sentence(breaks[0].statement)} — it was ${breaks[0].confidence}% sure.` }
      : {}),
    did: done.length > 0 ? done.map((q) => q.title) : where ? [where] : [],
  }
}


/* --------------------------------------------------------------- the week */

/** How many days a week card covers. */
const WEEK_DAYS = 7

/**
 * The week as one postable card, built the same way the day is and read on
 * the same scale, so the two can be held side by side.
 *
 * Only days that were actually filed count. A week averaged over days the
 * user never lived would be a number about nothing, so an empty day is a
 * gap in the bars rather than a zero in the average, and the card says how
 * many days are behind it.
 */
export function weekCard(reports: DailyReport[], now: Date): ReportCard | null {
  const stamps = Array.from({ length: WEEK_DAYS }, (_, i) =>
    dayStamp(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - (WEEK_DAYS - 1 - i),
      ),
    ),
  )

  const byDay = new Map(reports.map((report) => [report.day, report]))
  const filed = stamps
    .map((stamp) => byDay.get(stamp))
    .filter((report): report is DailyReport => report !== undefined)
  if (filed.length === 0) return null

  const bars: StoryBar[] = stamps.map((stamp) => {
    const report = byDay.get(stamp)
    return {
      label: shortWeekday(stamp),
      value: report?.predictability ?? 0,
      filed: report !== undefined,
    }
  })

  const sum = (pick: (report: DailyReport) => number) =>
    filed.reduce((total, report) => total + pick(report), 0)

  const predictability = Math.round(sum((r) => r.predictability) / filed.length)
  const defied = sum((r) => r.defied)
  const total = sum((r) => r.total)
  const done = filed.flatMap((report) =>
    report.quests.filter((quest) => quest.reaction === 'done'),
  )

  const highlights: Highlight[] = [
    { label: 'Days filed', value: `${filed.length} of ${WEEK_DAYS}` },
    { label: 'Proved wrong', value: `${defied} of ${total}` },
    {
      label: 'Points',
      value: `${sum((r) => r.points)} of ${sum((r) => r.outOf)}`,
    },
  ]
  // The day it knew you least is the week's own statistic: a day's card has
  // no way to say it, and it is the thing a user would point at.
  if (filed.length >= 2) {
    const loosest = [...filed].sort(
      (a, b) => a.predictability - b.predictability,
    )[0]
    highlights.push({ label: 'Loosest day', value: longWeekday(loosest.day) })
  } else if (done.length > 0) {
    highlights.push({ label: 'Side quests', value: `${done.length} done` })
  }

  const breaks = filed
    .flatMap((report) => report.predictions)
    .filter((prediction) => prediction.verdict === 'defied')
    .sort((a, b) => b.confidence - a.confidence)

  // Titles rather than counts: what somebody did reads better than how much.
  const titles = [...new Set(done.map((quest) => quest.title))]
  const where = [...new Set(filed.flatMap((report) => report.categories))]
    .slice(0, 3)
    .map((category) => CATEGORY_LABELS[category as Category])
    .join(' · ')

  return {
    day: stamps[stamps.length - 1],
    when: dayRange(stamps[0], stamps[stamps.length - 1]),
    period: 'week',
    predictability,
    verdict: verdictFor(predictability),
    line:
      filed.length === 1
        ? 'One day in. The week has barely started.'
        : `${defied} of its ${total} guesses went wrong across ${filed.length} days.`,
    highlights,
    ...(breaks[0]
      ? {
          bestBreak: `${sentence(breaks[0].statement)} — it was ${breaks[0].confidence}% sure.`,
        }
      : {}),
    did: titles.length > 0 ? titles.slice(0, 3) : where ? [where] : [],
    bars,
  }
}
