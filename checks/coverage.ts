import { checks } from './harness'
import { ALL_QUESTIONS, QUESTION_STEPS } from '../src/data'
import { isQuestionVisible, pruneHiddenAnswers } from '../src/services/profileBuilder'

/**
 * The questions, as a set. Every one of them costs the user a tap before
 * they have seen a single thing the app does, so each has to be askable,
 * answerable, and reachable by somebody.
 */
const { assert } = checks('coverage')

const BASE: Record<string, string | string[]> = {
  chronotype: 'morning', wake: 'early', studies: 'yes', studyField: 'Law',
  studySpot: 'library', works: 'no', sport: ['gym'], sportFreq: 'few',
  commute: 'walk', social: 'some', screen: 'mid', coffee: 'one',
  budget: 'medium', freeWhen: 'varies', livesWith: 'flatmates',
  hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
}

console.log('\n1. every question is well formed')

const ids = new Set<string>()
for (const question of ALL_QUESTIONS) {
  assert(`${question.id} is used once`, !ids.has(question.id))
  ids.add(question.id)
  assert(`${question.id} asks something`, question.label.trim().length > 0)

  const options = question.options ?? []
  if (options.length === 0) {
    // A free-text question. Nothing to check beyond the label.
    continue
  }
  assert(`${question.id} offers a real choice`, options.length >= 2, `${options.length}`)

  const values = new Set<string>()
  for (const option of options) {
    assert(`${question.id}: "${option.value}" is used once`, !values.has(option.value))
    values.add(option.value)
    assert(`${question.id}: "${option.value}" has a label`, option.label.trim().length > 0)
  }
}

console.log('\n2. every question belongs to a step the user walks through')

const inSteps = new Set(QUESTION_STEPS.flatMap((step) => step.questions.map((q) => q.id)))
for (const question of ALL_QUESTIONS) {
  assert(`${question.id} is on a step`, inSteps.has(question.id))
}
for (const step of QUESTION_STEPS) {
  assert(`the "${step.title}" step asks something`, step.questions.length > 0)
  assert(`the "${step.title}" step has a title`, step.title.trim().length > 0)
}

console.log('\n3. a question that depends on another can still be reached')

for (const question of ALL_QUESTIONS) {
  const depends = question.dependsOn
  if (!depends) {
    assert(`${question.id} is always asked`, isQuestionVisible(question, pruneHiddenAnswers(BASE)))
    continue
  }
  // The answer it waits for has to be one somebody can actually give.
  const parent = ALL_QUESTIONS.find((q) => q.id === depends.id)
  assert(`${question.id} waits on a real question`, parent !== undefined, depends.id)
  if (!parent) continue

  const wanted = Array.isArray(depends.equals) ? depends.equals : [depends.equals]
  const offered = new Set((parent.options ?? []).map((o) => o.value))
  for (const value of wanted) {
    assert(
      `${question.id} waits on "${parent.id}: ${value}", which is on offer`,
      offered.size === 0 || offered.has(value),
    )
  }

  // And with that answer given, it shows up.
  const open = pruneHiddenAnswers({ ...BASE, [parent.id]: wanted[0] })
  assert(`${question.id} appears once its answer is given`, isQuestionVisible(question, open))
}

console.log('\n4. an answer that stops applying is dropped, not kept')

for (const question of ALL_QUESTIONS) {
  const depends = question.dependsOn
  if (!depends) continue
  const parent = ALL_QUESTIONS.find((q) => q.id === depends.id)
  if (!parent) continue
  const wanted = Array.isArray(depends.equals) ? depends.equals : [depends.equals]
  const other = (parent.options ?? [])
    .map((o) => o.value)
    .find((value) => !wanted.includes(value))
  if (other === undefined) continue

  const answered = { ...BASE, [parent.id]: wanted[0], [question.id]: 'anything' }
  const changed = pruneHiddenAnswers({ ...answered, [parent.id]: other })
  assert(
    `changing ${parent.id} drops the now-hidden ${question.id}`,
    !(question.id in changed),
  )
}
