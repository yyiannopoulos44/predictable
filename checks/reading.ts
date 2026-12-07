import { checks } from './harness'
import { ALL_QUESTIONS } from '../src/data'
import type { UserProfile } from '../src/data'
import { understandingsFor, UNDERSTANDING_COUNT } from '../src/services/understanding'
import { isQuestionVisible, pruneHiddenAnswers } from '../src/services/profileBuilder'
import { questRecommender } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'

const { ok, fail } = checks('reading')

const profileFor = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: pruneHiddenAnswers({
    chronotype: 'morning', wake: 'early',
    studies: 'yes', studySpot: 'library',
    works: 'no',
    sport: ['gym'], sportFreq: 'few', commute: 'walk',
    social: 'some', screen: 'mid', coffee: 'one',
    budget: 'medium', freeWhen: 'varies', livesWith: 'flatmates',
    hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
    ...answers,
  }),
  createdAt: 1_770_000_000_000,
})

/* --------------------------------------------------------- 1. shape of it */
console.log('\n1. the readings are claims the user can actually correct')

const base = profileFor({})
const readings = understandingsFor(base)
if (readings.length > 0 && readings.length <= UNDERSTANDING_COUNT)
  ok(`${readings.length} readings`)
else fail(`${readings.length} readings, wanted 1 to ${UNDERSTANDING_COUNT}`)

for (const r of readings) {
  if (!ALL_QUESTIONS.some((q) => q.id === r.question.id))
    fail(`${r.id} points at a question that does not exist: ${r.question.id}`)
  if (!isQuestionVisible(r.question, base.answers))
    fail(`${r.id} points at ${r.question.id}, which this profile cannot see`)
  if (base.answers[r.question.id] === undefined)
    fail(`${r.id} claims something from an unanswered question`)
  if (!/[.!]$/.test(r.statement)) fail(`${r.id} statement is not a sentence`)
}
ok('every reading names a visible, answered question')

if (new Set(readings.map((r) => r.question.id)).size === readings.length)
  ok('no two readings hang off the same question')
else fail('two readings would be corrected by the same answer')

const sorted = readings.every((r, i, a) => i === 0 || a[i - 1].strength >= r.strength)
if (sorted) ok('surest claim first')
else fail('the readings are not ordered by strength')

/* ------------------------------------------------- 2. nobody gets an empty screen */
console.log('\n2. every kind of person gets something read back')

const CHRONO = ['morning', 'night', 'neither']
const WAKE = ['early', 'normal', 'late', 'verylate']
const SOCIAL = ['lots', 'some', 'little']
const SCREEN = ['low', 'mid', 'high', 'unknown']
const COMMUTE = ['walk', 'bike', 'transit', 'car', 'home']
const STUDIES: [string, Record<string, string | string[]>][] = [
  ['studies, library', { studies: 'yes', studySpot: 'library' }],
  ['studies, home', { studies: 'yes', studySpot: 'home' }],
  ['studies, nowhere', { studies: 'yes', studySpot: 'nowhere' }],
  ['no studies', { studies: 'no' }],
]
const WORK = ['no', 'part', 'full']
const SPORTS: [string, Record<string, string | string[]>][] = [
  ['gym often', { sport: ['gym'], sportFreq: 'most' }],
  ['gym rarely', { sport: ['gym'], sportFreq: 'rare' }],
  ['no sport', { sport: ['none'] }],
]

let combos = 0
let fewest = { n: Infinity, who: '' }
let emptyFor: string[] = []
for (const chronotype of CHRONO)
  for (const wake of WAKE)
    for (const social of SOCIAL)
      for (const screen of SCREEN)
        for (const commute of COMMUTE)
          for (const [studyLabel, study] of STUDIES)
            for (const works of WORK)
              for (const [sportLabel, sport] of SPORTS) {
                combos += 1
                const label = `${chronotype} ${wake} ${social} ${screen} ${commute} ${studyLabel} work:${works} ${sportLabel}`
                const p = profileFor({ chronotype, wake, social, screen, commute, works, ...study, ...sport })
                const rs = understandingsFor(p)
                if (rs.length === 0 && emptyFor.length < 3) emptyFor.push(label)
                if (rs.length < fewest.n) fewest = { n: rs.length, who: label }
                for (const r of rs) {
                  if (!isQuestionVisible(r.question, p.answers))
                    fail(`${r.id} is uncorrectable for ${label}`)
                  if (p.answers[r.question.id] === undefined)
                    fail(`${r.id} read from nothing for ${label}`)
                }
              }
if (emptyFor.length === 0) ok(`${combos} profiles, fewest readings ${fewest.n} (${fewest.who})`)
else fail(`no reading at all for ${emptyFor.join(' | ')}`)

/* -------------------------------------------------- 3. "wrong" changes the model */
console.log('\n3. calling a reading wrong changes what the app does')

const today = new Date(2026, 2, 17)
const ranked = (p: UserProfile) =>
  questRecommender.rank(questRecommender.initialState(p), {
    today, predictions: predictionEngine.predictionsFor(today, p), crew: [], profile: p,
  })

for (const r of readings) {
  const q = r.question
  const current = base.answers[q.id]
  const other = q.options?.find((o) => o.value !== current)?.value
  if (!other) { fail(`${r.id} cannot be corrected: its question has no other option`); continue }

  const corrected = profileFor({ [q.id]: q.kind === 'multi' ? [other] : other })
  const after = understandingsFor(corrected)

  // What matters is that the user sees the claim move, not that its id goes.
  const still = after.find((a) => a.statement === r.statement && a.basis === r.basis)
  if (still) fail(`correcting ${q.id} left "${r.statement}" word for word`)
  else ok(`"${r.statement.slice(0, 48)}…" changed once ${q.id} was corrected`)

  const before = predictionEngine.predictionsFor(today, base).map((p) => p.id).join()
  const nowP = predictionEngine.predictionsFor(today, corrected).map((p) => p.id).join()
  const beforeQ = ranked(base).map((x) => x.quest.id).join()
  const nowQ = ranked(corrected).map((x) => x.quest.id).join()
  if (before !== nowP || beforeQ !== nowQ)
    ok(`correcting ${q.id} moved the ${before !== nowP ? 'predictions' : 'quest order'}`)
  else fail(`correcting ${q.id} changed nothing downstream`)
}
