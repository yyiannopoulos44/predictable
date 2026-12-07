import { checks } from './harness'
import { QUESTS } from '../src/data'
import type { UserProfile } from '../src/data'
import { isPossibleFor } from '../src/services/recommenderService'

/**
 * `requires` and `avoidWhen` look like opposites and are not. `requires`
 * fails on an answer the user never gave, which is right for "only students
 * get this" and wrong for "not if you work evenings" — the second would
 * hide the quest from everybody who skipped the question.
 *
 * It is the kind of thing that is invisible until somebody skips a question,
 * so it is checked here rather than trusted.
 */
const { assert } = checks('exclusive')

const profileFor = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers,
  createdAt: 1_770_000_000_000,
})

const blank = profileFor({})

/** The least a quest needs before anything else is allowed to decide. */
const satisfying = (quest: (typeof QUESTS)[number]) => {
  const answers: Record<string, string | string[]> = {}
  for (const [questionId, values] of Object.entries(quest.requires ?? {})) {
    answers[questionId] = values[0]
  }
  return answers
}

console.log('\n1. a skipped question hides what requires it')

const gated = QUESTS.filter((q) => q.requires !== undefined)
assert('some quests require an answer', gated.length > 0, `${gated.length}`)

for (const quest of gated) {
  assert(
    `${quest.id} is not offered to somebody who answered nothing`,
    !isPossibleFor(quest, blank),
  )
  // And is offered once the answer is there.
  assert(
    `${quest.id} comes back once the answer is given`,
    isPossibleFor(quest, profileFor(satisfying(quest))),
  )
}

console.log('\n2. a skipped question does not hide what merely avoids it')

const avoiding = QUESTS.filter((q) => q.avoidWhen !== undefined)
assert('some quests avoid an answer', avoiding.length > 0, `${avoiding.length}`)

for (const quest of avoiding) {
  // With whatever it requires already answered, so only `avoidWhen` is left
  // to decide. A quest can carry both, and only `requires` may hide it here.
  const enough = satisfying(quest)
  assert(
    `${quest.id} is still offered to somebody who skipped the question it avoids on`,
    isPossibleFor(quest, profileFor(enough)),
  )
  // And goes away for the answer it names.
  for (const [questionId, values] of Object.entries(quest.avoidWhen!)) {
    for (const value of values) {
      assert(
        `${quest.id} goes away on "${questionId}: ${value}"`,
        !isPossibleFor(quest, profileFor({ ...enough, [questionId]: value })),
      )
    }
  }
}

console.log('\n3. the never list only ever removes')

const avoiders = QUESTS.filter((q) => (q.avoid ?? []).length > 0)
assert('some quests can be ruled out by hand', avoiders.length > 0, `${avoiders.length}`)

for (const quest of avoiders) {
  const enough = satisfying(quest)
  for (const value of quest.avoid!) {
    assert(
      `${quest.id} is gone for somebody who said "${value}" is off the table`,
      !isPossibleFor(quest, profileFor({ ...enough, neverDo: [value] })),
    )
  }
  assert(
    `${quest.id} survives an unrelated never`,
    isPossibleFor(quest, profileFor({ ...enough, neverDo: ['nothing-in-particular'] })),
  )
}
