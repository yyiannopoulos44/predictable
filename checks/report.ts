import { checks } from './harness'
import { PREDICTION_SEEDS } from '../src/data'
import type { CheckIn, Prediction, Proof, ProofLog, UserProfile } from '../src/data'
import { collectReport, dayStamp, reportCard } from '../src/services/reportService'
import { predictionEngine } from '../src/services/predictionService'
import { questRecommender } from '../src/services/recommenderService'
import { questsForDay } from '../src/services/dayQuests'
import { pruneHiddenAnswers } from '../src/services/profileBuilder'

const { ok, fail, assert } = checks('report')

const profile: UserProfile = {
  identity: { name: 'Nikos Pappas', email: 'n@e.gr', age: 22, gender: 'male' },
  answers: pruneHiddenAnswers({
    chronotype: 'morning', wake: 'early', studies: 'yes', studyField: 'Law',
    studySpot: 'library', works: 'no', sport: ['gym'], sportFreq: 'few',
    commute: 'walk', social: 'some', screen: 'mid', coffee: 'one',
    budget: 'medium', freeWhen: 'varies', livesWith: 'flatmates',
    hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
  }),
  createdAt: 1_770_000_000_000,
  guess: { predictability: 40, ownCall: 'Coffee before anything else' },
}

const today = new Date(2026, 2, 17)
const predictions = predictionEngine.predictionsFor(today, profile)
const state = questRecommender.initialState(profile)
const quests = questRecommender.rank(state, { today, predictions, crew: [], profile })
/** The day's own: the ones the report is built around. */
const dayQuests = questsForDay(quests, today)

// Two broken, one that happened; one break backed up with a written note.
const checkIn: CheckIn = {}
predictions.forEach((p, i) => { checkIn[p.id] = i === 1 ? 'hit' : 'defied' })
const secret = 'I was at Yiorgos house until 2am, do not tell anyone'
const proof: ProofLog = {
  [predictions[0].id]: { kind: 'note', note: secret } as Proof,
}
const score = predictionEngine.score(predictions, checkIn, proof)!

const doneQuest = quests[0].quest
const anotherQuest = quests[1].quest
const feedback = { [doneQuest.id]: 'done' as const, [anotherQuest.id]: 'less' as const }
const shared = { [doneQuest.id]: true }
const followUps: Record<string, string> = {}
for (const p of predictions)
  if (p.followUp && checkIn[p.id] === p.followUp.when)
    followUps[p.id] = p.followUp.options[0].value

const report = collectReport({
  today, score, predictions, proof, followUps, dayQuests,
  doneToday: [doneQuest], questFeedback: feedback, sharedQuests: shared,
  guess: profile.guess,
})

/* ------------------------------------------------------- 1. the whole day */
console.log('\n1. the report carries the day')

if (report.day === '2026-03-17') ok(`day stamped ${report.day}`)
else fail(`day stamped ${report.day}, wanted the local calendar day`)
if (dayStamp(new Date(2026, 0, 5)) === '2026-01-05') ok('single digits padded')
else fail(`dayStamp pads wrong: ${dayStamp(new Date(2026, 0, 5))}`)

if (report.predictions.length === predictions.length) ok(`all ${report.predictions.length} predictions`)
else fail(`${report.predictions.length} of ${predictions.length} predictions`)

if (report.defied === 2 && report.total === 3) ok(`${report.defied} of ${report.total} broken`)
else fail(`counted ${report.defied} of ${report.total}`)

if (report.predictability === score.predictability)
  ok(`score ${report.predictability}`)
else fail('the report disagrees with the score on screen')

// The points are the day's quests, not the predictions. A day with one
// finished quest carries what that quest was worth and nothing else.
if (report.points === doneQuest.worth || !dayQuests.some((r) => r.quest.id === doneQuest.id))
  ok(`points ${report.points}, from the quests`)
else fail(`points ${report.points}, wanted ${doneQuest.worth}`)
if (report.outOf === dayQuests.reduce((sum, r) => sum + r.quest.worth, 0))
  ok(`out of ${report.outOf}`)
else fail(`out of ${report.outOf}`)

if (report.guessed === 40) ok('the user\'s own guess travels')
else fail('the guess was dropped')

const verdicts = report.predictions.map((p) => p.verdict).join()
if (verdicts === predictions.map((p) => checkIn[p.id]).join()) ok('every verdict matches')
else fail(`verdicts came out ${verdicts}`)

if (report.quests.some((q) => q.id === doneQuest.id && q.reaction === 'done'))
  ok('what was done is in')
else fail('the finished quest is missing')
if (report.quests.some((q) => q.id === anotherQuest.id && q.reaction === 'less'))
  ok('what was turned down is in')
else fail('a rejection is not recorded')
const untouched = report.quests.filter((q) => !q.reaction)
if (untouched.length > 0) ok(`${untouched.length} offered and ignored, which is also a signal`)
else fail('only reacted-to quests are reported, so ignoring one says nothing')

if (report.quests.find((q) => q.id === doneQuest.id)?.shared === true)
  ok('sharing with the crew is recorded')
else fail('what was shared is not in the report')

// Forced rather than hoped for: whether a given day happens to issue a
// prediction that asks one is not the thing being tested here.
const withQ = PREDICTION_SEEDS.find((seed) => seed.followUp)!
const forced = [{ ...withQ, confidence: withQ.baseConfidence }] as Prediction[]
const forcedCheckIn: CheckIn = { [withQ.id]: withQ.followUp!.when }
const forcedScore = predictionEngine.score(forced, forcedCheckIn)!
const chosen = withQ.followUp!.options[1]
const forcedReport = collectReport({
  today, score: forcedScore, predictions: forced, proof: {},
  followUps: { [withQ.id]: chosen.value }, dayQuests, doneToday: [],
  questFeedback: {}, sharedQuests: {},
})
const carried = forcedReport.predictions[0].followUp
if (carried?.answer === chosen.label && carried.question === withQ.followUp!.question)
  ok(`the evening's answer travels: "${carried.question}" — "${carried.answer}"`)
else fail(`the follow-up answer did not make it: ${JSON.stringify(carried)}`)

// And the question is dropped when it was never answered.
const unanswered = collectReport({
  today, score: forcedScore, predictions: forced, proof: {}, followUps: {},
  dayQuests, doneToday: [], questFeedback: {}, sharedQuests: {},
})
if (unanswered.predictions[0].followUp === undefined)
  ok('an unanswered follow-up is absent rather than empty')
else fail('an unanswered follow-up is reported as if it had been answered')

/* -------------------------------------------------- 2. what it leaves behind */
console.log('\n2. what the user wrote stays on the device')

const asText = JSON.stringify(report)
if (!asText.includes(secret)) ok('a written note never leaves')
else fail('THE NOTE TEXT IS IN THE REPORT')
if (!asText.includes('photoName')) ok('no photo name')
else fail('a photo name is in the report')
const kinds = report.predictions.map((p) => p.proof).filter(Boolean)
if (kinds.includes('note')) ok('the kind of proof is kept, which is a fact about the day')
else fail('proof was dropped entirely; the kind is worth keeping')
if (!asText.includes(profile.identity.email)) ok('no email')
else fail('the email is in the report')
if (!asText.includes(profile.answers.studyField as string)) ok('no profile answers copied in')
else fail('the report duplicates the profile')

/* ------------------------------------------------------------- 3. the card */
console.log('\n3. the card is something somebody would post')

const card = reportCard(report, score.verdict)
if (card.predictability === report.predictability) ok(`big number ${card.predictability}`)
else fail('the card shows a different number from the report')
if (card.highlights.length >= 2 && card.highlights.length <= 4)
  ok(`${card.highlights.length} tiles: ${card.highlights.map((h) => h.label).join(', ')}`)
else fail(`${card.highlights.length} tiles, which will not lay out`)
if (card.bestBreak) ok(`best break: ${card.bestBreak}`)
else fail('two broken and the card names none of them')
const sureBreak = report.predictions.filter((p) => p.verdict === 'defied')
  .sort((a, b) => b.confidence - a.confidence)[0]
if (card.bestBreak?.includes(`${sureBreak.confidence}%`)) ok('it picks the surest one')
else fail('the card does not name the surest break')
if (card.did.length > 0) ok(`and: ${card.did.join(', ')}`)
else fail('the card says nothing about what the user did')
const cardText = JSON.stringify(card)
if (!cardText.includes(secret) && !cardText.includes(profile.identity.email))
  ok('nothing private on the shareable card')
else fail('THE CARD WOULD POST SOMETHING PRIVATE')

/* --------------------------------------------- 4. the card holds every day */
console.log('\n4. every shape of day still makes a card')

let combos = 0
for (let mask = 0; mask < 8; mask += 1) {
  for (const withGuess of [true, false]) {
    for (const done of [[], [quests[0].quest], [quests[0].quest, quests[2].quest]]) {
      combos += 1
      const ci: CheckIn = {}
      predictions.forEach((p, i) => { ci[p.id] = (mask >> i) & 1 ? 'defied' : 'hit' })
      const sc = predictionEngine.score(predictions, ci)!
      const r = collectReport({
        today, score: sc, predictions, proof: {}, followUps: {}, dayQuests,
        doneToday: done, questFeedback: Object.fromEntries(done.map((q) => [q.id, 'done' as const])),
        sharedQuests: {}, ...(withGuess ? { guess: profile.guess } : {}),
      })
      const c = reportCard(r, sc.verdict)
      const label = `mask:${mask} guess:${withGuess} done:${done.length}`
      if (c.highlights.length < 2 || c.highlights.length > 4)
        fail(`${c.highlights.length} tiles for ${label}`)
      if (!c.line || !c.verdict) fail(`empty headline for ${label}`)
      if (c.did.length === 0) fail(`nothing to say for ${label}`)
      const brokeSomething = Object.values(ci).includes('defied')
      if (brokeSomething && !c.bestBreak) fail(`a break with no best break for ${label}`)
      if (!brokeSomething && c.bestBreak) fail(`no breaks but a best break for ${label}`)
    }
  }
}
ok(`${combos} shapes of day, all of them postable`)

/* ------------------------------------------------- 5. one report per day */
console.log('\n5. a day is filed once')

const again = collectReport({
  today, score, predictions, proof, followUps, dayQuests,
  doneToday: [doneQuest], questFeedback: feedback, sharedQuests: shared,
  guess: profile.guess,
})
if (again.day === report.day) ok('the same day stamps the same, so the store replaces rather than piles up')
else fail('two collections of one day disagree on the day')

/*
 * What comes back out of storage.
 *
 * `outOf` and a quest's `ofTheDay` arrived in phase 12 with the day that is
 * worth ten. A report written before them cannot answer what its day asked
 * for, and the validator used to keep it: `worthIn` then read it as a day
 * that asked for nothing, which quietly shrank the week's denominator and
 * the board with it. The bets' validator drops a phase 11 bet for the same
 * reason — a record that cannot answer the question is worse than none.
 */
import { isReport } from '../src/store/reportStorage'

const whole = {
  day: '2026-12-10',
  filedAt: 1,
  predictability: 60,
  points: 4,
  outOf: 10,
  defied: 1,
  total: 3,
  predictions: [],
  quests: [
    { id: 'q', title: 'q', category: 'food', worth: 4, ofTheDay: true, shared: false },
  ],
  categories: [],
}

assert('a whole report comes back', isReport(whole))
assert('one with no outOf is dropped', !isReport({ ...whole, outOf: undefined }))
assert(
  'one whose quests predate the day is dropped',
  !isReport({ ...whole, quests: [{ id: 'q', title: 'q', category: 'food', shared: false }] }),
)
assert(
  'and one whose quests carry no worth',
  !isReport({ ...whole, quests: [{ id: 'q', title: 'q', category: 'food', ofTheDay: true, shared: false }] }),
)
assert('a quest list may still be empty', isReport({ ...whole, quests: [] }))
for (const missing of ['day', 'filedAt', 'predictability', 'points', 'defied', 'total'])
  assert(`one with no ${missing} is dropped`, !isReport({ ...whole, [missing]: undefined }))
assert('and anything that is not an object', !isReport('a report') && !isReport(null))

/*
 * And the numbers are bounded, not only typed.
 *
 * They did not need to be while the week re-added the report's quest list
 * and was bounded by it. Now that `pointsIn` reads the record's own figure,
 * `"points": 999` in localStorage is 999 on the board, a negative `outOf`
 * prints "0 of -10", and one NaN turns the whole week into one. A number
 * that cannot be true of a day is not a number this app will print.
 */
for (const points of [-5, 11, 999, NaN, Infinity, -Infinity])
  assert(`points of ${points} is dropped`, !isReport({ ...whole, points }))
for (const outOf of [-10, 11, 1e9, NaN, Infinity])
  assert(`an outOf of ${outOf} is dropped`, !isReport({ ...whole, outOf }))
for (const predictability of [-1, 101, NaN, Infinity])
  assert(`a predictability of ${predictability} is dropped`, !isReport({ ...whole, predictability }))

assert('points may equal what the day asked for', isReport({ ...whole, points: 10, outOf: 10 }))
assert('a day that paid nothing is a day', isReport({ ...whole, points: 0 }))
assert(
  'a short day is a day, and still cannot overpay',
  isReport({ ...whole, points: 7, outOf: 7 }) && !isReport({ ...whole, points: 8, outOf: 7 }),
)
assert('more defied than there were predictions is dropped', !isReport({ ...whole, defied: 4, total: 3 }))
assert('and a filedAt that is not a time', !isReport({ ...whole, filedAt: NaN }))
