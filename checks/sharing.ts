import { checks } from './harness'
import { CREW } from '../src/data'
import type { CheckIn, ProfileSettings, UserProfile } from '../src/data'
import { collectReport } from '../src/services/reportService'
import { predictionEngine } from '../src/services/predictionService'
import { questRecommender } from '../src/services/recommenderService'
import { pruneHiddenAnswers, sharesByDefault } from '../src/services/profileBuilder'

/**
 * Sharing is a decision, and it is off until the user makes it. What this
 * holds is the quiet half of that: the default, what the report says a quest
 * was, and that a photo can never ride along inside the report — the picture
 * is the open page's, and nothing else gets a copy.
 */
const { assert } = checks('sharing')

console.log('\n1. nothing is shared by default')

const answers = pruneHiddenAnswers({
  chronotype: 'morning', wake: 'early', studies: 'no', works: 'no',
  sport: ['none'], commute: 'walk', social: 'some', screen: 'mid',
  coffee: 'one', budget: 'medium', freeWhen: 'varies', livesWith: 'alone',
  hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
})
const profile = (settings?: UserProfile['settings']): UserProfile => ({
  identity: { name: 'Elena Dimou', email: 'e@example.gr', age: 23, gender: 'female' },
  answers,
  createdAt: 1_770_000_000_000,
  ...(settings ? { settings } : {}),
})

assert('no profile at all shares nothing', sharesByDefault(null) === false)
assert('a profile with no settings shares nothing', sharesByDefault(profile()) === false)
assert(
  'a profile that has never answered the question shares nothing',
  // The type requires the flag; `localStorage` does not. An older build's
  // profile can come back without it, and that must read as "no".
  sharesByDefault(profile({} as ProfileSettings)) === false,
)
assert(
  'switching it off stays off',
  sharesByDefault(profile({ shareQuestsByDefault: false })) === false,
)
assert(
  'and only an explicit yes turns it on',
  sharesByDefault(profile({ shareQuestsByDefault: true })) === true,
)

console.log('\n2. the report says what was shown and what was not')

const today = new Date(2026, 11, 8)
const me = profile()
const predictions = predictionEngine.predictionsFor(today, me)
const state = questRecommender.initialState(me)
const quests = questRecommender.rank(state, { today, predictions, crew: [], profile: me })
const checkIn: CheckIn = Object.fromEntries(
  predictions.map((p, i) => [p.id, i === 0 ? 'defied' : 'hit']),
)
const score = predictionEngine.score(predictions, checkIn)!

const shown = quests[0].quest
const kept = quests[1].quest
const report = collectReport({
  today,
  score,
  predictions,
  proof: {},
  followUps: {},
  dayQuests: quests,
  doneToday: [shown, kept],
  questFeedback: { [shown.id]: 'done', [kept.id]: 'done' },
  // The second one was done and deliberately not shown to anybody.
  sharedQuests: { [shown.id]: true, [kept.id]: false },
})

const entry = (id: string) => report.quests.find((q) => q.id === id)
assert('the shared one is recorded as shared', entry(shown.id)?.shared === true)
assert('the private one is recorded as private', entry(kept.id)?.shared === false)
assert(
  'a quest nobody decided about is private',
  report.quests
    .filter((q) => q.id !== shown.id && q.id !== kept.id)
    .every((q) => q.shared === false),
)
assert(
  'sharing is a boolean, never a missing key the reader has to guess at',
  report.quests.every((q) => typeof q.shared === 'boolean'),
)
assert('both quests are in the report whatever was shared', entry(shown.id) !== undefined && entry(kept.id) !== undefined)

console.log('\n3. a quest in the report can carry no picture')

const ALLOWED = ['id', 'title', 'category', 'worth', 'ofTheDay', 'reaction', 'shared']
for (const q of report.quests) {
  const extra = Object.keys(q).filter((k) => !ALLOWED.includes(k))
  assert(`"${q.id}" carries nothing but what the model needs`, extra.length === 0, extra.join(', '))
}
// The store holds the photo as an object URL and the report is never given
// it. If one ever leaked in, this is what would catch it.
const json = JSON.stringify(report)
for (const trace of ['blob:', 'data:image', '.jpg', '.jpeg', '.png', '.heic', 'objectURL']) {
  assert(`no "${trace}" anywhere in the filed report`, !json.toLowerCase().includes(trace))
}
assert('and no email either', !json.includes('@example.gr'))

console.log('\n4. shared and done are different things in the crew data too')

// If every quest the crew did was also shared, the distinction the Crew
// screen is built on would be invisible in the sample data.
const held = CREW.filter((m) => m.lovedQuests.some((id) => !m.sharedQuests.includes(id)))
assert(
  'somebody in the crew did something they kept to themselves',
  held.length > 0,
  CREW.map((m) => `${m.name} ${m.sharedQuests.length}/${m.lovedQuests.length}`).join(', '),
)
assert(
  'and nobody shares more than they did',
  CREW.every((m) => m.sharedQuests.length <= m.lovedQuests.length),
)
console.log(`${held.length} of ${CREW.length} crew keep something back`)
