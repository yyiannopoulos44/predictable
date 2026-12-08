import type {
  AcceptedPhoto,
  PhotoCheck,
  PhotoReviewer,
  PhotoSubmission,
  PhotoVerdict,
  ReviewContext,
} from './types'
import { dayStamp } from './reportService'

/**
 * The mock reviewer, and the third thing in this app standing in for a model
 * that is not here yet. The predictor and the recommender have had that shape
 * since phase 3; this one keeps it, because a photograph is exactly the kind
 * of thing a real model would be asked about and exactly the kind of thing
 * this one cannot see.
 *
 * So it checks what can honestly be checked from the file: that it decodes,
 * that it is the size of a photograph, that it was made today, that there is
 * more than one tone in the frame, and that it is not a picture already used
 * for something else. Those are real, every one of them is a number the user
 * can be shown, and together they are enough to make "approved" mean
 * something.
 *
 * What it cannot do is see what is in the picture. That question is in the
 * list too, marked `unjudged`, with a line saying a model would be asked it.
 * Passing it quietly would be the dishonest version of the same screen: a
 * check that always passes is decoration, and this is an app whose whole
 * argument is that a verdict without its reasoning deserves distrust.
 */

/** The side of the luminance grid. 8x8 is the classic average hash. */
export const GRID_SIDE = 8

/**
 * Below this, the frame is flat enough to be a lens cap, a blank screen or a
 * one-colour fill. Set low on purpose: a photograph of a white wall is a
 * poor proof but it is still a photograph, and refusing it would be this
 * reviewer pretending to a judgement it has not got. Deciding that a wall is
 * not the quest is the model's job, and it is the check above that is
 * waiting for one.
 */
const FLAT_BELOW = 4

/** The smallest edge that could be a photograph rather than an icon. */
const MIN_EDGE = 320

/** Bits of difference under which two pictures are the same picture. */
const SAME_WITHIN = 6

/** The grid's mean luminance. */
const mean = (grid: number[]) =>
  grid.reduce((sum, v) => sum + v, 0) / Math.max(1, grid.length)

/** How far the frame varies from its own average, in levels of grey. */
export function spread(grid: number[]): number {
  if (grid.length === 0) return 0
  const avg = mean(grid)
  const variance =
    grid.reduce((sum, v) => sum + (v - avg) ** 2, 0) / grid.length
  return Math.sqrt(variance)
}

/**
 * The average hash: each cell against the picture's own mean, one bit each.
 * It survives a resize and a re-encode, which is the point — the same shot
 * sent twice is the same hash even if the second one went through a chat app.
 */
export function averageHash(grid: number[]): string {
  const avg = mean(grid)
  return grid.map((v) => (v >= avg ? '1' : '0')).join('')
}

/** How many bits two hashes disagree on. */
export function hashDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY
  let distance = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) distance += 1
  return distance
}

/** The accepted photo this one is a repeat of, if it is a repeat of any. */
export function repeatOf(
  hash: string,
  accepted: AcceptedPhoto[],
): AcceptedPhoto | null {
  for (const other of accepted) {
    if (hashDistance(hash, other.hash) <= SAME_WITHIN) return other
  }
  return null
}

function checksFor(
  photo: PhotoSubmission,
  context: ReviewContext,
  hash: string,
): PhotoCheck[] {
  const { quest, now, accepted } = context
  const shortest = Math.min(photo.width, photo.height)
  const variation = spread(photo.grid)
  const repeat = repeatOf(hash, accepted)
  const takenOn = dayStamp(new Date(photo.takenAt))
  const today = dayStamp(now)

  return [
    {
      id: 'decodes',
      label: 'It is a picture',
      state: photo.width > 0 && photo.height > 0 ? 'passed' : 'failed',
      detail:
        photo.width > 0 && photo.height > 0
          ? `${photo.name} opened at ${photo.width}×${photo.height}.`
          : `${photo.name} could not be opened as an image.`,
    },
    {
      id: 'size',
      label: 'Big enough to show anything',
      state: shortest >= MIN_EDGE ? 'passed' : 'failed',
      detail:
        shortest >= MIN_EDGE
          ? `Its shortest edge is ${shortest}px.`
          : `Its shortest edge is ${shortest}px, under the ${MIN_EDGE}px a photograph has.`,
    },
    {
      id: 'today',
      label: 'Taken today',
      state: takenOn === today ? 'passed' : 'failed',
      detail:
        takenOn === today
          ? 'The file was made today.'
          : `The file was made on ${takenOn}, and today is ${today}.`,
    },
    {
      id: 'detail',
      label: 'More than a blank frame',
      state: variation >= FLAT_BELOW ? 'passed' : 'failed',
      detail:
        variation >= FLAT_BELOW
          ? `The frame varies by ${variation.toFixed(1)} levels of grey.`
          : `The frame varies by ${variation.toFixed(1)} levels of grey, which is a flat colour.`,
    },
    {
      id: 'fresh',
      label: 'Not a picture you have already used',
      state: repeat === null ? 'passed' : 'failed',
      detail:
        repeat === null
          ? 'It matches nothing accepted today.'
          : `It is the shot already accepted for “${repeat.title}”.`,
    },
    {
      // The one this reviewer is not able to answer, said out loud rather
      // than passed quietly. When a model is connected it answers here and
      // nothing else on this screen has to change.
      id: 'shows-the-quest',
      label: 'It shows the quest',
      state: 'unjudged',
      detail: `Nothing here can see inside a picture. A model would be asked whether this one shows “${quest.title}”.`,
    },
  ]
}

function summarise(checks: PhotoCheck[]): string {
  const failed = checks.find((c) => c.state === 'failed')
  if (failed) return `${failed.label} — ${failed.detail}`

  const passed = checks.filter((c) => c.state === 'passed').length
  const waiting = checks.filter((c) => c.state === 'unjudged').length
  return waiting === 0
    ? `All ${passed} checks passed.`
    : `${passed} checks passed, and ${waiting === 1 ? 'one is' : `${waiting} are`} waiting for a model.`
}

export const photoReviewer: PhotoReviewer = {
  // Async because the real one is a network call to a model. Today's answer
  // is immediate, and the screens are written for the wait either way.
  async review(photo, context): Promise<PhotoVerdict> {
    const hash = averageHash(photo.grid)
    const checks = checksFor(photo, context, hash)
    return {
      approved: !checks.some((c) => c.state === 'failed'),
      checks,
      summary: summarise(checks),
      hash,
    }
  },
}
