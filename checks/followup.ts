import { checks } from './harness'
import { QUESTS, PREDICTION_SEEDS, ALL_QUESTIONS } from '../src/data'
import type { UserProfile } from '../src/data'
import { questRecommender, isPossibleFor } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'
import { isQuestionVisible, pruneHiddenAnswers } from '../src/services/profileBuilder'
import { coldStartDeck } from '../src/services/coldStart'

const { ok, fail } = checks('followup')

const ALL_TAGS = new Set(QUESTS.flatMap((q) => q.tags))
const profileFor = (answers: Record<string, string | string[]> = {}): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: pruneHiddenAnswers({
    chronotype: 'morning', wake: 'early', studies: 'yes', studyField: 'Marine Biology',
    studySpot: 'library', works: 'no', sport: ['gym'], sportFreq: 'few',
    commute: 'walk', social: 'some', screen: 'mid', coffee: 'one',
    budget: 'medium', freeWhen: 'varies', livesWith: 'flatmates', hasCar: 'no',
    hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced', ...answers,
  }),
  createdAt: 1_770_000_000_000,
})
const today = new Date(2026, 2, 17)
const rankWith = (p: UserProfile, state = questRecommender.initialState(p)) =>
  questRecommender.rank(state, {
    today, predictions: predictionEngine.predictionsFor(today, p), crew: [], profile: p,
  })

/* --------------------------------------------- 1. no question goes unread */
console.log('\n1. every question still changes something downstream')

const questionIds = ALL_QUESTIONS.map((q) => q.id)
const read = new Set<string>()
for (const q of QUESTS) {
  for (const k of Object.keys(q.requires ?? {})) read.add(k)
  for (const k of Object.keys(q.avoidWhen ?? {})) read.add(k)
}
for (const s of PREDICTION_SEEDS) for (const k of Object.keys(s.requires ?? {})) read.add(k)
// Read by the derivation rather than by a filter.
for (const k of ['breakHabits', 'studies', 'sport', 'sportFreq', 'screen', 'social',
  'commute', 'coffee', 'chronotype', 'wake', 'works', 'studySpot', 'appetite',
  'neverDo', 'area', 'studyField', 'yBedtime', 'yCoffee', 'yCoffeePlace',
  'yCoffeeWith', 'yTransport', 'yLunch', 'shareQuests'])
  read.add(k)

const dead = questionIds.filter((id) => !read.has(id))
if (dead.length === 0) ok(`all ${questionIds.length} questions are read by something`)
else fail(`nothing reads: ${dead.join(', ')}`)

if (!questionIds.includes('studyPlace')) ok('studyPlace is gone')
else fail('studyPlace is still asked and still read by nothing')

/* ------------------------------------------------- 2. shifts rule hours out */
console.log('\n2. a shift pattern rules out the quests that need those hours')

const shiftGated = QUESTS.filter((q) => q.avoidWhen?.workShift)
if (shiftGated.length > 0) ok(`${shiftGated.length} quests read the shift answer: ${shiftGated.map((q) => q.id).join(', ')}`)
else fail('workShift is a filter that filters nothing')

for (const shift of ['day', 'evening', 'mixed']) {
  const p = profileFor({ works: 'part', workShift: shift })
  const out = shiftGated.filter((q) => q.avoidWhen!.workShift!.includes(shift))
  const list = rankWith(p)
  const leaked = out.filter((q) => list.some((r) => r.quest.id === q.id))
  if (leaked.length === 0) ok(`${shift} shifts: ${out.length ? out.map((q) => q.id).join(', ') : 'nothing'} ruled out`)
  else fail(`${shift} shifts still offered ${leaked.map((q) => q.id).join(', ')}`)
}

// The majority never answer it, and they must lose nothing.
const noShift = rankWith(profileFor({ works: 'no' }))
const stillThere = shiftGated.every((q) => noShift.some((r) => r.quest.id === q.id))
if (stillThere) ok('somebody who does not work keeps every one of them')
else fail('an unanswered shift question hid quests from everybody')

// And the question is now asked of full-timers too.
const shiftQ = ALL_QUESTIONS.find((q) => q.id === 'workShift')!
for (const works of ['part', 'full']) {
  if (isQuestionVisible(shiftQ, profileFor({ works }).answers)) ok(`asked of ${works}-timers`)
  else fail(`${works}-timers are never asked when their shifts are`)
}
if (!isQuestionVisible(shiftQ, { works: 'no' })) ok('not asked of people who do not work')
else fail('people who do not work are asked about their shifts')

/* ------------------------------------------------ 3. the subject reaches a quest */
console.log('\n3. what you study turns up in a suggestion')

const named = rankWith(profileFor({ studyField: 'Marine Biology' }))
const subject = named.find((r) => /Marine Biology/.test(r.quest.blurb))
if (subject) ok(`${subject.quest.id}: ${subject.quest.blurb}`)
else fail('studyField is collected and never spoken back')

const blank = rankWith(profileFor({ studyField: '' }))
const fallback = blank.find((r) => r.quest.id === subject?.quest.id)
if (fallback && !/\{/.test(fallback.quest.blurb)) ok(`without an answer: ${fallback.quest.blurb}`)
else fail('the subject quest shows a raw token when the answer is blank')

const nonStudent = rankWith(profileFor({ studies: 'no' }))
if (!nonStudent.some((r) => r.quest.id === subject?.quest.id))
  ok('never offered to somebody who does not study')
else fail('a non-student is asked to read around their subject')

/* ----------------------------------------------- 4. the follow-ups are wired */
console.log('\n4. every follow-up asks something that moves the list')

const withFollowUp = PREDICTION_SEEDS.filter((s) => s.followUp)
if (withFollowUp.length >= 3) ok(`${withFollowUp.length} predictions ask a follow-up`)
else fail(`only ${withFollowUp.length} follow-ups, which is not worth a screen`)

for (const seed of withFollowUp) {
  const f = seed.followUp!
  if (f.options.length < 2) fail(`${seed.id}: a question with ${f.options.length} option(s)`)
  for (const o of f.options) {
    const unknown = o.lifts.filter((t) => !ALL_TAGS.has(t))
    if (unknown.length > 0) fail(`${seed.id}/${o.value} lifts tags no quest carries: ${unknown.join(', ')}`)
    const carriers = QUESTS.filter((q) => q.tags.some((t) => o.lifts.includes(t))).length
    if (carriers < 2) fail(`${seed.id}/${o.value} lifts tags only ${carriers} quest(s) carry`)
    if (!/[.!]$/.test(o.nudge)) fail(`${seed.id}/${o.value} nudge is not a sentence`)
  }
  if (new Set(f.options.map((o) => o.value)).size !== f.options.length)
    fail(`${seed.id} repeats an option value`)
}
ok('every option lifts real tags and has a line to show for it')

/* ------------------------------------------------ 5. an answer moves the order */
console.log('\n5. answering one actually reorders the quests')

const p = profileFor()
for (const seed of withFollowUp) {
  for (const option of seed.followUp!.options) {
    const before = questRecommender.initialState(p)
    const after = questRecommender.liftTags(before, option.lifts)
    const wasOrder = rankWith(p, before).map((r) => r.quest.id).join()
    const nowOrder = rankWith(p, after).map((r) => r.quest.id).join()
    if (wasOrder === nowOrder)
      fail(`${seed.id}/${option.value} changed nothing in the ranking`)
    for (const tag of option.lifts) {
      if (!(after.tagAffinity[tag] > before.tagAffinity[tag]))
        fail(`${seed.id}/${option.value} did not raise ${tag}`)
    }
    if (JSON.stringify(before.taste) !== JSON.stringify(after.taste))
      fail(`${seed.id}/${option.value} moved the category taste, which is not its job`)
    if (JSON.stringify(before.feedback) !== JSON.stringify(after.feedback))
      fail(`${seed.id}/${option.value} wrote into the quest feedback`)
  }
}
ok(`all ${withFollowUp.reduce((n, s) => n + s.followUp!.options.length, 0)} answers reorder the list and touch nothing else`)

/* ------------------------------------- 6. a follow-up is reachable, not dead data */
console.log('\n6. somebody can actually be asked each one')

for (const seed of withFollowUp) {
  let reachable = false
  for (const sport of [['gym'], ['none']])
    for (const social of ['lots', 'some', 'little'])
      for (let wd = 0; wd < 7; wd += 1) {
        const date = new Date(2026, 2, 15 + wd)
        const prof = profileFor({ sport, social, sportFreq: sport[0] === 'none' ? undefined as never : 'few' })
        if (predictionEngine.predictionsFor(date, prof).some((x) => x.id === seed.id))
          reachable = true
      }
  if (reachable) ok(`${seed.id} is issued to somebody in a normal week`)
  else fail(`${seed.id} carries a follow-up nobody will ever be shown`)
}

/* ------------------------------------- 7. nothing starved by the new filters */
console.log('\n7. the pool survives the shift filter')

let worst = { n: Infinity, who: '' }
for (const works of ['no', 'part', 'full'])
  for (const shift of ['day', 'evening', 'mixed', undefined])
    for (const studies of ['yes', 'no'])
      for (const neverDo of [[], ['strangers', 'spend', 'cold', 'early', 'public']]) {
        const prof = profileFor({ works, studies, neverDo, ...(shift ? { workShift: shift } : {}) })
        const n = QUESTS.filter((q) => isPossibleFor(q, prof)).length
        const deck = coldStartDeck(prof)
        const label = `works:${works} shift:${shift ?? '-'} studies:${studies} never:${neverDo.length}`
        if (n < 8) fail(`only ${n} quests possible for ${label}`)
        if (deck.length < 10) fail(`deck of ${deck.length} for ${label}`)
        if (n < worst.n) worst = { n, who: label }
      }
ok(`smallest pool ${worst.n} quests (${worst.who})`)
