import { CATEGORY_LABELS } from '../data'
import type { CrewMember, Quest, Signal } from '../data'
import { clamp } from './random'
import type { FriendForecaster } from './types'

/**
 * The fourth mocked model: how likely one of your friends is to finish a
 * given quest today.
 *
 * It exists because of the bets. A bet whose odds come from nowhere is a
 * number with a percent sign on it, and this app has spent eleven phases
 * arguing that such a number deserves distrust — so the odds are derived
 * from a reading, and the reading shows its working like every other one
 * here.
 *
 * What it is allowed to read is narrow on purpose. The app knows five things
 * about Marina — what she has got on with, what her days revolve around, how
 * readable the model finds her, how many days that is over, and what she
 * chose to show — and not one of them is her profile. There is no server and
 * no account of hers, so this reads what the crew data can honestly back and
 * nothing else.
 *
 * Three things push the number and a fourth holds it back:
 *
 * 1. Whether they have done this one before. The strongest thing on the
 *    list, and the only one that is about this quest rather than about them.
 * 2. Whether it falls in the part of the day they build around.
 * 3. How far it breaks a routine, weighed against how readable they are.
 *    Asking the most predictable person in the crew to do the hardest tier
 *    of quest is asking for the one thing they reliably do not do.
 * 4. How many days are behind the reading. Under a month the whole swing is
 *    pulled back toward a coin flip, because twelve days of Stavros is not
 *    the same evidence as forty-one of Nefeli, and a model that spoke with
 *    the same confidence about both would be lying about one of them.
 *
 * There is no clock here, and that is deliberate. Nothing the app knows
 * about a friend changes with the date, so a date argument would be a
 * parameter nothing reads. What does change with the day — which friend,
 * which quest, and what actually happens — belongs to the bet.
 */

/** No evidence either way is a coin flip, and says so. */
const BASE = 0.5
/** They have done this one. The biggest single thing on the card. */
const DONE_BEFORE = 0.26
/**
 * They have not. Weaker than its opposite on purpose: the pool is 48 quests
 * and nobody has touched most of them, so "never done it" is close to no
 * information at all, while "done it" is a fact about them and this quest.
 */
const NEVER_DONE = -0.14
/** It lands in the half of the day they live in. */
const IN_ROUTINE = 0.14
const OFF_ROUTINE = -0.08
/** The full pull of the hardest tier against a perfectly readable person. */
const BREAK_WEIGHT = 0.24
/** Days of history before the reading is allowed its full swing. */
const FULL_WEIGHT = 30
/**
 * Nothing is ever certain. A 0 or a 1 would also mean odds a bet cannot be
 * made at, so the floor and the ceiling are what keep both halves honest.
 */
const FLOOR = 0.05
const CEILING = 0.95

/** One thing that moved the number, with the sentence it contributes. */
type Pull = {
  label: string
  detail: string
  /** Signed, in the same units as the chance itself. */
  pull: number
  /** How it reads inside the reason, without a subject. */
  clause: string
}

const routineLabels = (member: CrewMember) =>
  member.routine.map((c) => CATEGORY_LABELS[c].toLowerCase())

const list = (parts: string[]) =>
  parts.length < 2
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`

const capitalise = (line: string) =>
  line.charAt(0).toUpperCase() + line.slice(1)

function historyPull(member: CrewMember, quest: Quest): Pull {
  const count = member.lovedQuests.length
  const done = member.lovedQuests.includes(quest.id)
  return {
    label: `${count} quests they have got on with`,
    detail: done
      ? 'This one is among them.'
      : 'This one is not among them, and most of the pool is not.',
    pull: done ? DONE_BEFORE : NEVER_DONE,
    clause: done
      ? 'they have done this one before'
      : 'they have never done this one',
  }
}

function routinePull(member: CrewMember, quest: Quest): Pull {
  const inIt = member.routine.includes(quest.category)
  const theirs = list(routineLabels(member))
  const label = CATEGORY_LABELS[quest.category].toLowerCase()
  return {
    label: 'Their own routine',
    detail: inIt
      ? `Their day is built around ${theirs}, and this one is ${label}.`
      : `Their day is built around ${theirs}. This one is ${label}.`,
    pull: inIt ? IN_ROUTINE : OFF_ROUTINE,
    clause: inIt
      ? `${label} is what their day is built around`
      : 'it is not the part of the day they live in',
  }
}

function breakPull(member: CrewMember, quest: Quest): Pull {
  // Disruption 1 is a quest that fits in a normal day, so it pulls nothing:
  // there is no routine to leave.
  const howFar = (quest.disruption - 1) / 2
  const pull = -howFar * (member.predictability / 100) * BREAK_WEIGHT
  return {
    label: `Disruption ${quest.disruption} of 3`,
    detail:
      howFar === 0
        ? 'This one fits inside a normal day, so it asks nothing of them.'
        : `The model reads their day right ${member.predictability}% of the time, and this asks them out of it.`,
    pull,
    clause: `this breaks a routine the model reads right ${member.predictability}% of the time`,
  }
}

const weigh = (pulls: Pull[]): Signal[] => {
  const total = pulls.reduce((sum, p) => sum + Math.abs(p.pull), 0)
  // Weights say what actually moved the number rather than being authored
  // alongside it, so they cannot drift away from the arithmetic above.
  return pulls.map((p) => ({
    label: p.label,
    detail: p.detail,
    weight: total === 0 ? 1 / pulls.length : Math.abs(p.pull) / total,
  }))
}

/**
 * How far the thin-evidence pull-back is worth mentioning, in points of
 * chance. Tied to what actually moved rather than to the trust figure, so
 * the sentence cannot overstate a reading it barely touched.
 */
const WELL_BACK = 5
const SLIGHTLY_BACK = 1

function reasonFrom(member: CrewMember, pulls: Pull[], moved: number): string {
  const strong = pulls
    .filter((p) => p.pull !== 0)
    .sort((a, b) => Math.abs(b.pull) - Math.abs(a.pull))
    .slice(0, 2)

  const first = strong[0]
  const second = strong[1]
  // "but" where the two strongest point opposite ways, which is most of the
  // interesting readings: done it before, and it is still a hard ask.
  const joiner =
    second && Math.sign(first.pull) !== Math.sign(second.pull) ? 'but' : 'and'
  const body = second
    ? `${first.clause}, ${joiner} ${second.clause}`
    : first.clause

  // Said in proportion: twelve days of somebody moves the number a quarter
  // of the way back, twenty-eight days moves it three points, and a sentence
  // that described both the same way would be the model overclaiming about
  // its own uncertainty.
  const thin =
    moved >= WELL_BACK
      ? ` Only ${member.daysTracked} days of them, so the reading is pulled well back toward a coin flip.`
      : moved >= SLIGHTLY_BACK
        ? ` ${member.daysTracked} days of them, so it is pulled slightly back toward a coin flip.`
        : ''
  return `${capitalise(`${member.name} — ${body}.`)}${thin}`
}

export const friendForecaster: FriendForecaster = {
  forecast(member, quest) {
    const pulls = [
      historyPull(member, quest),
      routinePull(member, quest),
      breakPull(member, quest),
    ]

    const raw = pulls.reduce((p, pull) => p + pull.pull, BASE)
    // Shrinkage, not a cap: thin evidence loses its swing in both
    // directions, so a person the app barely knows comes out near the middle
    // whichever way their three signals point.
    const trust = Math.min(1, member.daysTracked / FULL_WEIGHT)
    const shrunk = BASE + (raw - BASE) * trust
    const moved = Math.round(Math.abs(shrunk - raw) * 100)

    const signals = weigh([
      ...pulls,
      ...(trust < 1
        ? [
            {
              label: `${member.daysTracked} days tracked`,
              detail: `Under ${FULL_WEIGHT} days of evidence, so the whole reading is pulled back toward ${Math.round(BASE * 100)}%.`,
              pull: shrunk - raw,
              clause: '',
            },
          ]
        : []),
    ])

    // Rounded to the percentage the card prints, before the odds are taken
    // from it. The odds have to be the odds on the number the user can see,
    // or the two halves of the same card disagree.
    const chance = clamp(Math.round(shrunk * 100) / 100, FLOOR, CEILING)

    return {
      memberId: member.id,
      questId: quest.id,
      chance,
      reason: reasonFrom(member, pulls, moved),
      signals,
      daysTracked: member.daysTracked,
      trust,
    }
  },
}

/* The bounds are exported so the checks can hold them without a second copy
   of the numbers sitting in the check file, drifting quietly. */
export {
  BASE as FORECAST_BASE,
  CEILING as FORECAST_CEILING,
  FLOOR as FORECAST_FLOOR,
  FULL_WEIGHT as FORECAST_FULL_WEIGHT,
}
