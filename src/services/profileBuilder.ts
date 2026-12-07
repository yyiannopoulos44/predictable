import {
  ALL_QUESTIONS,
  CATEGORIES,
  QUESTS,
  USER,
  type Answers,
  type Category,
  type Identity,
  type Question,
  type SeedRequirement,
  type TasteProfile,
  type UserProfile,
} from '../data'
import { clamp } from './random'

/** Every tag any quest carries, so the affinity map can never miss one. */
const ALL_TAGS = [...new Set(QUESTS.flatMap((q) => q.tags))]

const CATEGORY_SET = new Set<string>(CATEGORIES)
const isCategory = (value: string): value is Category => CATEGORY_SET.has(value)

/** The answer to a single-choice question, or undefined if unanswered. */
export function single(
  profile: UserProfile,
  questionId: string,
): string | undefined {
  const value = profile.answers[questionId]
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** The answers to a multi-choice question. Always an array. */
export function multi(profile: UserProfile, questionId: string): string[] {
  const value = profile.answers[questionId]
  if (Array.isArray(value)) return value
  return typeof value === 'string' && value !== '' ? [value] : []
}

/**
 * Category affinity from the answers. Neutral at 0.5, moved by what the user
 * said; with no profile at all we fall back to the sample user, so the app
 * still behaves if someone skips the questions.
 */
export function deriveTaste(profile: UserProfile | null): TasteProfile {
  if (!profile) return { ...USER.taste }

  const taste = Object.fromEntries(
    CATEGORIES.map((c) => [c, 0.5]),
  ) as TasteProfile
  const bump = (c: Category, by: number) => {
    taste[c] = clamp(taste[c] + by)
  }

  // "What would you like to break?" is the most direct statement of intent
  // the user ever gives us, so it moves the most.
  for (const value of multi(profile, 'breakHabits')) {
    if (isCategory(value)) bump(value, 0.28)
  }

  if (single(profile, 'studies') === 'yes') bump('study', 0.12)
  else if (single(profile, 'studies') === 'no') bump('study', -0.15)

  const sports = multi(profile, 'sport').filter((s) => s !== 'none')
  if (sports.length > 0) bump('movement', 0.14)
  const freq = single(profile, 'sportFreq')
  if (freq === 'most') bump('movement', 0.08)
  if (freq === 'rare') bump('movement', -0.08)

  const social = single(profile, 'social')
  if (social === 'lots') bump('social', 0.14)
  if (social === 'little') bump('social', -0.12)

  const screen = single(profile, 'screen')
  if (screen === 'high') bump('screen', 0.16)
  if (screen === 'low') bump('screen', -0.1)

  if (single(profile, 'chronotype') === 'night') bump('sleep', 0.12)
  const wake = single(profile, 'wake')
  if (wake === 'late' || wake === 'verylate') bump('sleep', 0.1)

  if (single(profile, 'coffee') === 'several') bump('food', 0.1)

  return taste
}

/** The same idea for quest tags: how willing, how social, how outdoors. */
export function deriveTagAffinity(
  profile: UserProfile | null,
): Record<string, number> {
  if (!profile) return { ...USER.tagAffinity }

  const tags = Object.fromEntries(ALL_TAGS.map((t) => [t, 0.5]))
  const bump = (tag: string, by: number) => {
    if (tag in tags) tags[tag] = clamp(tags[tag] + by)
  }

  // How hard the user asked to be pushed, which they answered directly.
  const appetite = single(profile, 'appetite')
  if (appetite === 'gentle') {
    bump('easy', 0.2)
    bump('hard', -0.2)
  }
  if (appetite === 'bold') {
    bump('hard', 0.22)
    bump('brave', 0.15)
    bump('easy', -0.1)
  }

  // Full-time work means less room in the day, whatever the appetite says.
  if (single(profile, 'works') === 'full') {
    bump('easy', 0.12)
    bump('hard', -0.12)
  }

  const commute = single(profile, 'commute')
  if (commute === 'walk' || commute === 'bike') bump('outdoors', 0.18)
  if (commute === 'car' || commute === 'home') bump('outdoors', -0.1)

  const social = single(profile, 'social')
  if (social === 'lots') {
    bump('people', 0.18)
    bump('solo', -0.08)
  }
  if (social === 'little') {
    bump('solo', 0.18)
    bump('people', -0.1)
  }

  const spot = single(profile, 'studySpot')
  if (spot === 'home') bump('home', 0.15)
  if (spot === 'library' || spot === 'cafe') bump('home', -0.1)
  if (spot === 'nowhere') bump('focus', 0.15)

  if (multi(profile, 'sport').filter((s) => s !== 'none').length > 0) {
    bump('discipline', 0.1)
  }

  return tags
}

/**
 * Whether a profile satisfies a requirement: every listed question must have
 * an answer among the accepted values, and a multi-choice answer counts if any
 * of its values match. Shared by predictions and insights so one rule governs
 * both.
 */
export function fitsProfile(
  requires: SeedRequirement | undefined,
  profile: UserProfile | null,
): boolean {
  if (!requires) return true
  if (!profile) return true
  for (const [questionId, accepted] of Object.entries(requires)) {
    const answer = profile.answers[questionId]
    const values = Array.isArray(answer) ? answer : answer ? [answer] : []
    if (values.length === 0) return false
    if (!values.some((v) => accepted.includes(v))) return false
  }
  return true
}

/**
 * Adding or removing one value from a multi-choice answer, honouring the
 * question's `exclusive` option. Returns a new array; the caller decides what
 * to do with it.
 */
export function toggleMultiAnswer(
  current: string[],
  value: string,
  exclusive?: string,
): string[] {
  const isOn = current.includes(value)

  if (exclusive && value === exclusive) {
    // The exclusive option stands alone, and tapping it again clears it.
    return isOn ? [] : [exclusive]
  }

  const next = isOn ? current.filter((v) => v !== value) : [...current, value]

  // Choosing anything real means the user is no longer saying "none".
  return exclusive ? next.filter((v) => v !== exclusive) : next
}

/**
 * Whether a question should be on screen at all, given what has been answered
 * so far. Screens ask this rather than working it out themselves.
 */
export function isQuestionVisible(
  question: Question,
  answers: Answers,
): boolean {
  if (question.dependsOn) {
    const parent = answers[question.dependsOn.id]
    const accepted = Array.isArray(question.dependsOn.equals)
      ? question.dependsOn.equals
      : [question.dependsOn.equals]
    if (typeof parent !== 'string' || !accepted.includes(parent)) return false
  }
  if (question.skipWhen) {
    const parent = answers[question.skipWhen.id]
    const values = Array.isArray(parent) ? parent : parent ? [parent] : []
    if (values.includes(question.skipWhen.includes)) return false
  }
  return true
}

/**
 * Answers for questions that are no longer on screen, removed. Without this a
 * profile keeps saying the user studies law after they answered "no".
 */
export function pruneHiddenAnswers(answers: Answers): Answers {
  const kept: Answers = {}
  for (const question of ALL_QUESTIONS) {
    if (!isQuestionVisible(question, answers)) continue
    if (question.id in answers) kept[question.id] = answers[question.id]
  }
  return kept
}

/**
 * The answers as readable pairs, for showing back what the user told us.
 * Option values are translated to their labels — nobody should be shown
 * "verylate".
 */
export function answerSummary(
  profile: UserProfile | null,
): { id: string; label: string; value: string }[] {
  if (!profile) return []
  const rows: { id: string; label: string; value: string }[] = []

  for (const question of ALL_QUESTIONS) {
    if (!isQuestionVisible(question, profile.answers)) continue
    const raw = profile.answers[question.id]
    if (raw === undefined || raw === '') continue

    const values = Array.isArray(raw) ? raw : [raw]
    if (values.length === 0) continue

    const labels = values.map(
      (v) => question.options?.find((o) => o.value === v)?.label ?? v,
    )
    rows.push({
      id: question.id,
      label: question.label,
      value: labels.join(', '),
    })
  }
  return rows
}

/**
 * Whether finished quests are shared without asking. Off for a profile that
 * predates the setting, because the safe reading of silence is "no".
 */
export function sharesByDefault(profile: UserProfile | null): boolean {
  return profile?.settings?.shareQuestsByDefault ?? false
}

/** Whether the crew see the user's days in a row. Off until turned on. */
export function sharesStreak(profile: UserProfile | null): boolean {
  return profile?.settings?.shareStreak ?? false
}

/** "Maria Papadopoulou" becomes "@mariap". Falls back to the email's name. */
export function handleFor(identity: Identity): string {
  const source = identity.name.trim() || identity.email.split('@')[0] || 'you'
  const [first = '', second = ''] = source.split(/\s+/)
  const slug = `${first}${second.slice(0, 1)}`
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return `@${slug || 'you'}`
}

/** Two letters for the avatar circle. */
export function initialsFor(identity: Identity): string {
  const parts = identity.name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return (identity.email[0] ?? 'Y').toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

/**
 * Which answer each {token} in a quest's text stands for, and what to say
 * when that answer is missing. The fallback is not optional: the sentence
 * still has to read for somebody who skipped the question.
 */
const TEMPLATE_TOKENS: Record<
  string,
  { questionId: string; fallback: string }
> = {
  area: { questionId: 'area', fallback: 'your neighbourhood' },
  studyField: { questionId: 'studyField', fallback: 'your subject' },
}

/**
 * Puts the user's own words into a suggestion, so a quest can name their part
 * of town. Done in the service, at ranking time, because screens do not
 * compute — they are handed the finished sentence.
 */
export function fillTemplate(
  text: string,
  profile: UserProfile | null,
): string {
  return text.replace(/\{(\w+)\}/g, (whole, token: string) => {
    const spec = TEMPLATE_TOKENS[token]
    if (!spec) return whole
    const answer = profile?.answers[spec.questionId]
    const value = Array.isArray(answer) ? answer[0] : answer
    return value && value.trim() !== '' ? value.trim() : spec.fallback
  })
}
