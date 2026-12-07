import { checks } from './harness'
import { YESTERDAY_STEP, QUESTION_STEPS, ALL_QUESTIONS } from '../src/data'
import { predictionEngine, personalSeedsFor, pruneHiddenAnswers } from '../src/services'
import type { Answers, UserProfile } from '../src/services'

const { assert } = checks('yesterday')
const ok = (condition: boolean, message: string) => assert(message, condition)
const DAY = 86_400_000
const created = new Date(2026, 11, 7).getTime()
const profile = (answers: Answers): UserProfile => ({
  identity: { name: 'Test', email: 't@example.com', age: 22, gender: 'unsaid' },
  answers, createdAt: created,
})

// Yesterday has to come first, or it is just another step.
ok(QUESTION_STEPS[0].id === 'yesterday', `first step is "${QUESTION_STEPS[0].id}"`)
ok(YESTERDAY_STEP.questions.length >= 4, 'too few questions about yesterday')
const ids = ALL_QUESTIONS.map(q => q.id)
ok(new Set(ids).size === ids.length, 'a yesterday question collides with an existing id')

const full: Answers = {
  yBedtime: '01:30', yCoffee: 'yes', yCoffeePlace: 'Taf', yCoffeeWith: 'friend',
  yTransport: 'walk', yLunch: 'souvlaki',
}

// Every specific the user gave must come back in the words.
const seeds = personalSeedsFor(profile(full))
ok(seeds.length === 4, `expected 4 personal seeds, got ${seeds.length}`)
const text = seeds.map(s => `${s.statement} ${s.reason} ${s.defyHint} ${s.signals.map(x=>x.detail).join(' ')}`).join(' | ')
for (const specific of ['01:30', 'Taf', 'souvlaki'])
  ok(text.includes(specific), `"${specific}" never appears in the predictions built from it`)
ok(text.includes('with a friend'), 'who the coffee was with was dropped')
ok(seeds.every(s => s.personal === true), 'a personal seed is not marked personal')

// Never a sentence with a blank in it.
for (const s of seeds) {
  for (const part of [s.statement, s.reason, s.defyHint])
    ok(!/undefined|\{|\}|\s{2,}/.test(part), `${s.id}: ragged text — "${part}"`)
  const sum = s.signals.reduce((a, x) => a + x.weight, 0)
  ok(Math.abs(sum - 1) < 0.02, `${s.id}: signal weights sum to ${sum.toFixed(2)}`)
}

// A missing answer produces no seed rather than an empty one.
for (const [answers, expected] of [
  [{}, 0],
  [{ yBedtime: '  ' }, 0],
  [{ yBedtime: '01:30' }, 1],
  [{ yCoffee: 'no', yCoffeePlace: 'Taf' }, 0],
  [{ yCoffee: 'yes' }, 0],
  [{ yTransport: 'stayed' }, 1],
] as [Answers, number][]) {
  const got = personalSeedsFor(profile(answers)).length
  ok(got === expected, `${JSON.stringify(answers)} -> ${got} seeds, expected ${expected}`)
}
ok(personalSeedsFor(null).length === 0, 'a null profile produced personal seeds')

// The day shown is fixed when the app loads, which is BEFORE the profile is
// created, so day one can be a few minutes "earlier" than createdAt.
const loadedFirst: UserProfile = { ...profile(full), createdAt: created + 90_000 }
const sameDay = predictionEngine.predictionsFor(new Date(created), loadedFirst)
ok(sameDay.every(x => x.personal),
   `a profile created later the same minute lost its personal predictions: ${sameDay.map(x=>x.id)}`)

// Day one has to lead with them.
const p = profile(full)
const dayOne = predictionEngine.predictionsFor(new Date(created), p)
ok(dayOne.length === 3, `day one gave ${dayOne.length} predictions`)
ok(dayOne.every(x => x.personal), `day one included a pool prediction: ${dayOne.map(x=>x.id)}`)
ok(new Set(dayOne.map(x => x.category)).size === 3, 'day one repeats a category')

// Still fresh on day two, done by day four.
const onDay = (n: number) => predictionEngine.predictionsFor(new Date(created + n * DAY), p)
ok(onDay(1).every(x => x.personal), 'day two stopped leading with yesterday')
ok(onDay(2).every(x => x.personal), 'day three stopped leading with yesterday')
ok(onDay(4).some(x => !x.personal), 'personal predictions still monopolise day five')

// They stay reachable afterwards rather than being thrown away.
let seenLater = false
for (let d = 3; d < 40; d++) if (onDay(d).some(x => x.personal)) seenLater = true
ok(seenLater, 'personal predictions vanish completely once they stop being fresh')

// Still deterministic, and still works for somebody who skipped the step.
ok(JSON.stringify(onDay(5)) === JSON.stringify(onDay(5)), 'the same day gives different predictions')
const bare = profile({})
for (let d = 0; d < 10; d++) {
  const got = predictionEngine.predictionsFor(new Date(created + d * DAY), bare)
  ok(got.length === 3, `no yesterday answers, day ${d}: ${got.length} predictions`)
}

// Pruning must not eat the dependent coffee answers while they apply.
const kept = pruneHiddenAnswers(full)
ok('yCoffeePlace' in kept && 'yCoffeeWith' in kept, 'coffee follow-ups pruned while coffee is yes')
ok(!('yCoffeePlace' in pruneHiddenAnswers({ ...full, yCoffee: 'no' })), 'answering "no" kept the place')

console.log(`day one: ${dayOne.map(x => x.id).join(', ')}`)
console.log(`  "${dayOne[0].statement}"`)
