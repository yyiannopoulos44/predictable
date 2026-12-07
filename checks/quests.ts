import { checks } from './harness'
import { ALL_QUESTIONS, CATEGORIES, PREDICTION_SEEDS, QUESTS, USER } from '../src/data'
import { fillTemplate } from '../src/services/profileBuilder'

/**
 * The quest pool, as data. Everything here is a promise the rest of the app
 * makes on this file's behalf: that a tag can be scored, that a `breaks` id
 * names something real, that a gate names a question somebody is asked.
 */
const { assert } = checks('quests')

console.log('\n1. the pool is well formed')

const ids = new Set<string>()
for (const quest of QUESTS) {
  assert(`${quest.id} has an id used once`, !ids.has(quest.id))
  ids.add(quest.id)
  assert(`${quest.id} has a title`, quest.title.trim().length > 0)
  assert(`${quest.id} has a blurb`, quest.blurb.trim().length > 0)
  assert(
    `${quest.id} is in a real category`,
    CATEGORIES.includes(quest.category),
    quest.category,
  )
  assert(`${quest.id} costs a sane amount of time`, quest.effort >= 0 && quest.effort <= 120)
  assert(
    `${quest.id} has a disruption the label array covers`,
    quest.disruption >= 1 && quest.disruption <= 3,
    `${quest.disruption}`,
  )
  assert(
    `${quest.id} has an appeal between 0 and 1`,
    quest.baseAppeal >= 0 && quest.baseAppeal <= 1,
  )
  assert(`${quest.id} carries at least one tag`, quest.tags.length > 0)
}

console.log('\n2. every tag is one the model can already weigh')

// A tag the sample profile has no affinity for falls back to 0.5 for every
// user forever: it is carried, scored and never moves. That is a tag doing
// nothing, which looks exactly like a tag doing something.
const known = new Set(Object.keys(USER.tagAffinity))
for (const quest of QUESTS) {
  for (const tag of quest.tags) {
    assert(`"${tag}" on ${quest.id} is known to the starting profile`, known.has(tag))
  }
}

const carried = new Map<string, number>()
for (const quest of QUESTS) {
  for (const tag of quest.tags) carried.set(tag, (carried.get(tag) ?? 0) + 1)
}
for (const tag of known) {
  assert(
    `the profile's "${tag}" affinity is carried by a quest`,
    (carried.get(tag) ?? 0) > 0,
  )
}

console.log('\n3. every category has somewhere to send you')

for (const category of CATEGORIES) {
  const n = QUESTS.filter((q) => q.category === category).length
  assert(`${category} has quests`, n >= 3, `${n}`)
}

console.log('\n4. a gate names a question somebody is actually asked')

const optionsFor = new Map(
  ALL_QUESTIONS.map((q) => [
    q.id,
    new Set((q.options ?? []).map((o) => o.value)),
  ]),
)

const checkGate = (
  quest: (typeof QUESTS)[number],
  gate: Record<string, string[]> | undefined,
  what: string,
) => {
  if (!gate) return
  for (const [questionId, values] of Object.entries(gate)) {
    const options = optionsFor.get(questionId)
    assert(
      `${quest.id} ${what} a question that exists`,
      options !== undefined,
      questionId,
    )
    if (!options) continue
    for (const value of values) {
      // A free-text question has no options; anything is a legal answer.
      if (options.size === 0) continue
      assert(
        `${quest.id} ${what} "${questionId}: ${value}", which is on offer`,
        options.has(value),
      )
    }
  }
}

for (const quest of QUESTS) {
  checkGate(quest, quest.requires, 'requires')
  checkGate(quest, quest.avoidWhen, 'avoids on')
}

const neverOptions = optionsFor.get('neverDo')
for (const quest of QUESTS) {
  for (const value of quest.avoid ?? []) {
    assert(
      `${quest.id} avoids "${value}", which somebody can put on their never list`,
      neverOptions?.has(value) === true,
    )
  }
}

console.log('\n5. a quest that names a prediction names a real one')

const seedIds = new Set(PREDICTION_SEEDS.map((s) => s.id))
for (const quest of QUESTS) {
  assert(`${quest.id} breaks something`, quest.breaks.length > 0)
  for (const id of quest.breaks) {
    assert(`${quest.id} breaks "${id}", which is a real seed`, seedIds.has(id))
  }
}

console.log('\n6. a templated blurb reads either way')

for (const quest of QUESTS) {
  const tokens = quest.blurb.match(/\{(\w+)\}/g) ?? []
  if (tokens.length === 0) continue
  const empty = fillTemplate(quest.blurb, null)
  assert(
    `${quest.id} reads without an answer: "${empty}"`,
    !empty.includes('{') && !empty.includes('}'),
  )
}
