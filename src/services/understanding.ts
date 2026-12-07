import { ALL_QUESTIONS, type Question, type UserProfile } from '../data'
import { multi, single } from './profileBuilder'

/**
 * A claim the model makes about the user, in its own words, with the answer
 * it was read from. The question comes along because a correction has to land
 * in the answer itself — a "wrong" button that only hides the sentence
 * changes nothing, and the user would be right not to trust it.
 */
export type Understanding = {
  id: string
  /** What the model thinks it worked out. */
  statement: string
  /** Why it thinks so, in one line. */
  basis: string
  /** The question to reopen when the user says this is wrong. */
  question: Question
  /** How sure the claim is, 0–1. Only the three surest are shown. */
  strength: number
}

/** How many claims the screen puts up at once. */
export const UNDERSTANDING_COUNT = 3

type Candidate = Omit<Understanding, 'question'> & { questionId: string }

/**
 * Reads the profile back as conclusions rather than as a list of answers.
 * The point of the screen is that the model says what it thinks it knows
 * before it guesses anything, so these are written as claims — "your day is
 * decided before noon", not "you chose: up early".
 */
export function understandingsFor(profile: UserProfile | null): Understanding[] {
  if (!profile) return []
  const candidates: Candidate[] = []
  const add = (c: Candidate) => candidates.push(c)

  const chronotype = single(profile, 'chronotype')
  if (chronotype === 'morning')
    add({
      id: 'early-shape',
      questionId: 'chronotype',
      statement: 'Your day is decided before noon.',
      basis: 'Early risers are the easiest people in the world to predict.',
      strength: 0.88,
    })
  else if (chronotype === 'night')
    add({
      id: 'late-shape',
      questionId: 'chronotype',
      statement: 'Nothing real happens before your second coffee.',
      basis: 'You said you come alive after midnight, so the morning is spare.',
      strength: 0.84,
    })

  // Each of these names the hour it was read from. Two answers that produce
  // the same sentence make a correction look ignored: the user changes the
  // answer, the claim does not move, and they are right not to believe it.
  const wake = single(profile, 'wake')
  if (wake === 'early' || wake === 'normal')
    add({
      id: 'fixed-start',
      questionId: 'wake',
      statement:
        wake === 'early'
          ? 'You are up before seven whatever the day holds.'
          : 'You are up between seven and nine whatever the day holds.',
      basis: 'A start that does not move is the strongest signal there is.',
      strength: 0.8,
    })
  else if (wake === 'late' || wake === 'verylate')
    add({
      id: 'loose-start',
      questionId: 'wake',
      statement:
        wake === 'late'
          ? 'Your morning starts somewhere between nine and eleven, and it is the part of the day you negotiate with.'
          : 'Your day begins after eleven, so the morning is not really yours to predict.',
      basis: 'A late start pushes everything after it.',
      strength: 0.74,
    })

  const spot = single(profile, 'studySpot')
  if (spot === 'library')
    add({
      id: 'work-elsewhere',
      questionId: 'studySpot',
      statement: 'You cannot work at home, so the day has a journey in it.',
      basis: 'You said the work happens at the library or on campus.',
      strength: 0.76,
    })
  else if (spot === 'home')
    add({
      id: 'work-at-home',
      questionId: 'studySpot',
      statement: 'Most days you do not need to leave the house at all.',
      basis: 'You said the work happens at home.',
      strength: 0.72,
    })
  else if (spot === 'nowhere')
    add({
      id: 'work-nowhere',
      questionId: 'studySpot',
      statement: 'Studying is the thing most likely to slip today.',
      basis: 'You said it honestly happens nowhere.',
      strength: 0.7,
    })

  const freq = single(profile, 'sportFreq')
  const sports = multi(profile, 'sport').filter((s) => s !== 'none')
  if (sports.length > 0 && (freq === 'most' || freq === 'few'))
    add({
      id: 'movement-habit',
      questionId: 'sportFreq',
      statement: 'Moving is a habit for you, not a plan you keep making.',
      basis: `You said ${freq === 'most' ? 'most days' : 'two or three times a week'}.`,
      strength: 0.73,
    })
  else if (sports.length > 0 && freq === 'rare')
    add({
      id: 'movement-intent',
      questionId: 'sportFreq',
      statement: 'The gym is something you mean to do rather than something you do.',
      basis: 'You named a sport and then said rarely.',
      strength: 0.71,
    })

  const social = single(profile, 'social')
  if (social === 'lots')
    add({
      id: 'evenings-busy',
      questionId: 'social',
      statement: 'Your evenings belong to other people.',
      basis: 'Out most days means the plans are rarely yours alone.',
      strength: 0.69,
    })
  else if (social === 'little')
    add({
      id: 'evenings-own',
      questionId: 'social',
      statement: 'Your evenings are yours, and they look much the same.',
      basis: 'Mostly on your own is the most repeatable evening there is.',
      strength: 0.68,
    })

  const screen = single(profile, 'screen')
  if (screen === 'high')
    add({
      id: 'phone-gaps',
      questionId: 'screen',
      statement: 'The phone fills every gap in your day, not every hour.',
      basis: 'Over five hours is almost never one long sitting.',
      strength: 0.66,
    })

  const commute = single(profile, 'commute')
  if (commute === 'walk' || commute === 'bike')
    add({
      id: 'same-route',
      questionId: 'commute',
      statement: 'You take the same route every time, and barely notice it.',
      basis: `Getting around ${commute === 'walk' ? 'on foot' : 'by bike'} fixes the route faster than anything else.`,
      strength: 0.64,
    })

  const coffee = single(profile, 'coffee')
  if (coffee === 'several')
    add({
      id: 'coffee-clock',
      questionId: 'coffee',
      statement: 'Coffee is the clock your day actually runs on.',
      basis: 'Several a day means the breaks are already scheduled.',
      strength: 0.62,
    })

  const works = single(profile, 'works')
  if (works === 'part' || works === 'full')
    add({
      id: 'shifts-shape',
      questionId: 'works',
      statement: 'Everything else in your week gets fitted around work.',
      basis: `You said you work ${works === 'full' ? 'full time' : 'part time'}.`,
      strength: 0.75,
    })

  return candidates
    .map((c) => ({
      ...c,
      question: ALL_QUESTIONS.find((q) => q.id === c.questionId),
    }))
    // A claim whose question has gone is a claim nothing can correct.
    .filter((c): c is Candidate & { question: Question } => Boolean(c.question))
    .sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id))
    .slice(0, UNDERSTANDING_COUNT)
    .map(({ questionId: _questionId, ...rest }) => rest)
}
