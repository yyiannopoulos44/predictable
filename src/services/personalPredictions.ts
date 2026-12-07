import type { PredictionSeed, UserProfile } from '../data'
import { single } from './profileBuilder'

/** A text answer, trimmed, or undefined when it was left empty. */
function text(profile: UserProfile, id: string): string | undefined {
  const value = profile.answers[id]
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

const COMPANY: Record<string, string> = {
  alone: 'on your own',
  friend: 'with a friend',
  work: 'with people from work or class',
}

const TRAVEL: Record<string, { future: string; past: string }> = {
  walk: { future: 'walk there again', past: 'walked' },
  bike: { future: 'take the bike again', past: 'cycled' },
  transit: { future: 'take the bus or the metro again', past: 'took public transport' },
  car: { future: 'drive again', past: 'drove' },
}

/**
 * Predictions built from what this user said about yesterday, rather than
 * drawn from the pool. They are the only ones that can say a time or a place
 * back to the user, which is what makes the first evening land.
 *
 * Each is produced only when its answer exists, so there is never a sentence
 * with a blank in it.
 */
export function personalSeedsFor(
  profile: UserProfile | null,
): PredictionSeed[] {
  if (!profile) return []
  const seeds: PredictionSeed[] = []

  const bedtime = text(profile, 'yBedtime')
  if (bedtime) {
    seeds.push({
      id: 'me-bedtime',
      category: 'sleep',
      personal: true,
      statement: `You will be in bed later than ${bedtime} again.`,
      baseConfidence: 84,
      reason: `Last night it was ${bedtime}, and one honest night beats a month of averages.`,
      defyHint: `Be in bed before ${bedtime}.`,
      weekdays: [],
      signals: [
        {
          label: 'Last night',
          detail: `You told us: ${bedtime}`,
          weight: 0.68,
        },
        {
          label: 'Nothing against it',
          detail: 'No reason yet to think that was the unusual night',
          weight: 0.32,
        },
      ],
    })
  }

  const place = text(profile, 'yCoffeePlace')
  if (single(profile, 'yCoffee') === 'yes' && place) {
    const company = COMPANY[single(profile, 'yCoffeeWith') ?? ''] ?? ''
    seeds.push({
      id: 'me-coffee',
      category: 'food',
      personal: true,
      statement: `Coffee from ${place} again, before the day gets going.`,
      baseConfidence: 88,
      reason: company
        ? `You were at ${place} ${company} yesterday, and coffee is the habit people break last.`
        : `You were at ${place} yesterday, and coffee is the habit people break last.`,
      defyHint: `Go somewhere that is not ${place}, or skip it entirely.`,
      weekdays: [],
      signals: [
        {
          label: 'Yesterday',
          detail: company ? `${place}, ${company}` : place,
          weight: 0.64,
        },
        {
          label: 'Coffee generally',
          detail: 'It is the first thing to become automatic',
          weight: 0.36,
        },
      ],
    })
  }

  const transport = single(profile, 'yTransport')
  if (transport === 'stayed') {
    seeds.push({
      id: 'me-stayed',
      category: 'movement',
      personal: true,
      statement: 'You will not leave the building today either.',
      baseConfidence: 79,
      reason: 'You did not go out yesterday, and one day in makes the next easier.',
      defyHint: 'Go outside once, for any reason at all.',
      weekdays: [],
      signals: [
        { label: 'Yesterday', detail: 'You stayed in', weight: 0.7 },
        {
          label: 'Days in',
          detail: 'They tend to arrive in pairs',
          weight: 0.3,
        },
      ],
    })
  } else if (transport && TRAVEL[transport]) {
    const { future, past } = TRAVEL[transport]
    seeds.push({
      id: 'me-transport',
      category: 'movement',
      personal: true,
      statement: `You will ${future}, the same as yesterday.`,
      baseConfidence: 81,
      reason: `Yesterday you ${past}. However people get around, they get around the same way tomorrow.`,
      defyHint: 'Get there another way, even if it takes longer.',
      weekdays: [],
      signals: [
        { label: 'Yesterday', detail: `You ${past}`, weight: 0.66 },
        {
          label: 'How routes work',
          detail: 'The way you went once is the way you go',
          weight: 0.34,
        },
      ],
    })
  }

  const lunch = text(profile, 'yLunch')
  if (lunch) {
    seeds.push({
      id: 'me-lunch',
      category: 'food',
      personal: true,
      statement: `Lunch will be ${lunch}, or close enough to it.`,
      baseConfidence: 76,
      reason: `That is what it was yesterday, and lunch is the meal that repeats.`,
      defyHint: `Eat something you have not eaten this week.`,
      weekdays: [],
      signals: [
        { label: 'Yesterday', detail: `Lunch was ${lunch}`, weight: 0.62 },
        {
          label: 'Lunch generally',
          detail: 'The least decided meal of the day',
          weight: 0.38,
        },
      ],
    })
  }

  return seeds
}
