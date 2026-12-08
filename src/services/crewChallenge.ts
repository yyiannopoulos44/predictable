import { CATEGORIES, CATEGORY_LABELS, QUESTS } from '../data'
import type { Category, CrewMember, Quest } from '../data'
import { fillTemplate } from './profileBuilder'
import { makeRandom } from './random'
import { isPossibleFor, likedReturnDay } from './recommenderService'
import { dayStamp } from './reportService'
import { longWeekday } from './story'
import type { RankContext, RecommenderState } from './types'
import { weekStart } from './wildCard'

/**
 * One thing a week put to the whole crew at once, chosen by reading where you
 * all actually stand: who has done it, who has not, whose part of the day it
 * belongs to, and whose run has just broken.
 *
 * The reading is the feature. Taking the day's top quest and writing "do this
 * with your friends" over it would be the same list with a social word on
 * top; what makes this worth having is that the card says *why this one*, in
 * a sentence the user can check against the Crew screen.
 *
 * Nobody is ever shown as having joined. There is no server and no way for
 * Marina to accept anything, so the only claims made here are the ones the
 * data can back: what each person has already done, and what their own
 * routine is about. This replaces the phase 3 pair card, which said the same
 * thing about one person and could say nothing about the rest.
 */

export type CrewReading =
  /** Two or more of them have done it and the user has not. */
  | 'catching-up'
  /** Nobody in the crew has touched it. */
  | 'first-for-everybody'
  /** Somebody's run has broken, and this is in their half of the day. */
  | 'back-on-it'
  /** It sits in the part of the day the most of you share. */
  | 'common-ground'

export type CrewChallenge = {
  /** The Monday of the week it belongs to. One a week, keyed by this. */
  week: string
  /** The last day it counts for: the Sunday of its own week. */
  until: string
  /** `Sunday` — a week-long thing has to say when the week is up. */
  untilWeekday: string
  quest: Quest
  /** Everybody it is put to, alphabetical. The crew is never ranked. */
  crew: CrewMember[]
  /** Those who have already done this one. Often empty, never invented. */
  done: CrewMember[]
  /** Which reading produced it. */
  reading: CrewReading
  /** That reading in one sentence, naming the people it is about. */
  why: string
}

/** Tried in this order, rotated weekly so each one gets its turn. */
const READINGS: CrewReading[] = [
  'catching-up',
  'first-for-everybody',
  'back-on-it',
  'common-ground',
]

/** Two is the fewest that makes "all of them" worth saying. */
const CATCHING_UP_NEEDED = 2

const alphabetical = (crew: CrewMember[]) =>
  [...crew].sort((a, b) => a.name.localeCompare(b.name))

/** English for a list of names: `Marina`, `Marina and Stavros`, `A, B and C`. */
export function nameList(names: string[]): string {
  if (names.length === 0) return 'Nobody'
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * `both` for two, `all` for more. The crew is five people and these counts
 * are real, so a sentence reading "Stavros and Despina all build their day
 * around food" would be a visible tell that nobody read the output.
 */
const everyone = (count: number) => (count === 2 ? 'both' : 'all')

const whoDid = (quest: Quest, crew: CrewMember[]) =>
  crew.filter((m) => m.lovedQuests.includes(quest.id))

/** How many of the crew build their day around this part of it. */
const routineCount = (category: Category, crew: CrewMember[]) =>
  crew.filter((m) => m.routine.includes(category)).length

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/**
 * What the week's challenge may be drawn from: everything except what the
 * user has turned down, what their profile rules out, and a like that is
 * still asleep. Three of the four rules `rank` uses.
 *
 * The fourth, the week's rest after finishing something, is left out on
 * purpose. The challenge is pinned to the week, and if finishing it took it
 * out of the pool the card would quietly become a different challenge the
 * moment somebody completed the first — which is the one week it most needs
 * to stay put. Whether the user has done it is the card's business, not the
 * pool's.
 */
function openToChallenge(
  state: RecommenderState,
  context: RankContext,
): Quest[] {
  return QUESTS.filter((quest) => {
    // "Fewer like this" is an answer here too, not a nudge down the page.
    if (state.feedback[quest.id] === 'less') return false
    if (!isPossibleFor(quest, context.profile)) return false
    // A saved quest is away until its day comes round, and putting it to the
    // crew would be the app spoiling its own surprise.
    if (state.feedback[quest.id] === 'liked') {
      const likedAt = state.likedAt[quest.id]
      if (
        likedAt !== undefined &&
        startOfDay(context.today) < likedReturnDay(quest.id, likedAt)
      )
        return false
    }
    return true
  })
}

type Candidate = { quest: Quest; done: CrewMember[]; why: string }

function candidatesFor(
  reading: CrewReading,
  open: Quest[],
  crew: CrewMember[],
): Candidate[] {
  if (reading === 'catching-up') {
    return open.flatMap((quest) => {
      const done = whoDid(quest, crew)
      if (done.length < CATCHING_UP_NEEDED) return []
      return [
        {
          quest,
          done,
          why: `${nameList(done.map((m) => m.name))} have ${everyone(done.length)} done this one already.`,
        },
      ]
    })
  }

  if (reading === 'first-for-everybody') {
    return open.flatMap((quest) =>
      whoDid(quest, crew).length > 0
        ? []
        : [
            {
              quest,
              done: [],
              why: 'Nobody in your crew has touched this one. It would be a first for all of you.',
            },
          ],
    )
  }

  if (reading === 'back-on-it') {
    // Only somebody who chose to show their run. A card reading "Nefeli has
    // lost hers" when Nefeli keeps that number to herself would be the app
    // telling the crew something she decided not to.
    const broken = crew.filter((m) => m.sharesStreak && m.streak === 0)
    return broken.flatMap((member) =>
      open
        .filter((quest) => member.routine.includes(quest.category))
        .map((quest) => ({
          quest,
          done: whoDid(quest, crew),
          why: `${member.name}'s run has gone. This one is in their half of the day, and starting again is easier with company.`,
        })),
    )
  }

  // common-ground: the part of the day the most of you share. The fallback,
  // because it is the one reading that can always be made — everybody's
  // routine says something, whether or not they have done anything.
  const ranked = [...CATEGORIES].sort(
    (a, b) =>
      routineCount(b, crew) - routineCount(a, crew) || a.localeCompare(b),
  )
  const top = ranked[0]
  if (top === undefined || routineCount(top, crew) === 0) return []
  const sharers = crew.filter((m) => m.routine.includes(top))
  return open
    .filter((quest) => quest.category === top)
    .map((quest) => ({
      quest,
      done: whoDid(quest, crew),
      why: `${nameList(sharers.map((m) => m.name))} ${
        sharers.length === 1
          ? 'builds their'
          : `${everyone(sharers.length)} build their`
      } day around ${CATEGORY_LABELS[top].toLowerCase()}. So does this one.`,
    }))
}

/**
 * The week's challenge, or null when there is no crew, or when nothing in the
 * pool is left that the user has not already answered.
 *
 * Weekly, not daily, and seeded by the week the same way the wild card is: a
 * challenge the whole crew is meant to get to cannot change under them
 * overnight. Stateless like the rest of the recommender — the week is read
 * off `context.today`, so a check can ask for any week it likes.
 */
export function crewChallengeFor(
  state: RecommenderState,
  context: RankContext,
): CrewChallenge | null {
  const crew = context.crew ?? []
  if (crew.length === 0) return null

  const monday = weekStart(context.today)
  const week = dayStamp(monday)
  const until = dayStamp(
    new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6),
  )
  const open = openToChallenge(state, context)
  if (open.length === 0) return null

  const rand = makeRandom(`crew-${week}`)
  // Rotated rather than drawn: over a month every reading gets its turn, so
  // the card does not spend four weeks saying the same kind of thing.
  const offset = Math.floor(rand() * READINGS.length)
  const order = READINGS.map((_, i) => READINGS[(offset + i) % READINGS.length])

  for (const reading of order) {
    const candidates = candidatesFor(reading, open, crew)
    if (candidates.length === 0) continue
    const picked = candidates[Math.floor(rand() * candidates.length)]
    return {
      week,
      until,
      untilWeekday: longWeekday(until),
      quest: {
        ...picked.quest,
        title: fillTemplate(picked.quest.title, context.profile ?? null),
        blurb: fillTemplate(picked.quest.blurb, context.profile ?? null),
      },
      crew: alphabetical(crew),
      done: alphabetical(picked.done),
      reading,
      why: picked.why,
    }
  }

  return null
}

/**
 * Whether the user finished it inside its own week. Not `doneToday`: the
 * challenge is a week long, and one finished on Tuesday is still finished on
 * Friday. Screens do not compute, so the week arithmetic lives here.
 */
export function challengeDone(
  challenge: CrewChallenge | null,
  state: RecommenderState,
): boolean {
  if (!challenge) return false
  const at = state.doneAt[challenge.quest.id]
  if (at === undefined) return false
  const day = dayStamp(new Date(at))
  return day >= challenge.week && day <= challenge.until
}
