import { checks } from './harness'
import { QUESTS, CATEGORIES } from '../src/data'
import type { ColdStart, UserProfile } from '../src/data'
import { coldStartDeck, summariseColdStart, DECK_SIZE } from '../src/services/coldStart'
import { questRecommender } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'

const { ok, fail } = checks('coldstart')

const profileFor = (
  answers: Record<string, string | string[]>,
  coldStart?: ColdStart,
): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: {
    studies: 'yes', sport: ['gym'], sportFreq: 'some', breakHabits: ['sleep'],
    appetite: 'balanced', budget: 'medium', freeWhen: 'varies',
    livesWith: 'flatmates', hasCar: 'yes', hasPet: 'yes',
    ...answers,
  },
  createdAt: 1_770_000_000_000,
  ...(coldStart === undefined ? {} : { coldStart }),
})

const today = new Date(2026, 2, 17)
const rankFor = (profile: UserProfile) =>
  questRecommender.rank(questRecommender.initialState(profile), {
    today,
    predictions: predictionEngine.predictionsFor(today, profile),
    crew: [],
    profile,
  })

/* ------------------------------------------------------------- 1. the deck */
console.log('\n1. the deck is ten cards, stable, and spans every category')

const base = profileFor({})
const deck = coldStartDeck(base)
if (deck.length === DECK_SIZE) ok(`${deck.length} cards`)
else fail(`deck has ${deck.length} cards, wanted ${DECK_SIZE}`)

const again = coldStartDeck(profileFor({}))
if (again.map((q) => q.id).join() === deck.map((q) => q.id).join())
  ok('the same profile gets the same deck twice')
else fail('the deck is not deterministic')

const other = coldStartDeck({ ...base, createdAt: base.createdAt + 86_400_000 })
if (other.map((q) => q.id).join() !== deck.map((q) => q.id).join())
  ok('a different profile gets a different deck')
else fail('every profile gets the same ten cards')

const cats = new Set(deck.map((q) => q.category))
if (cats.size === CATEGORIES.length) ok(`all ${cats.size} categories represented`)
else fail(`only ${cats.size} categories in the deck: ${[...cats].join(', ')}`)

if (new Set(deck.map((q) => q.id)).size === deck.length) ok('no card twice')
else fail('the deck repeats a quest')

const blocks = deck.filter((q, i) => i > 0 && q.category === deck[i - 1].category)
if (blocks.length <= 2) ok(`dealt mixed, ${blocks.length} same-category neighbour(s)`)
else fail(`the deck reads as blocks of category: ${blocks.length} neighbours`)

/* ---------------------------------------------- 2. it never asks the impossible */
console.log('\n2. nothing the user ruled out is ever on a card')

const NEVERS = ['strangers', 'spend', 'cold', 'early', 'public']
for (const tag of NEVERS) {
  const d = coldStartDeck(profileFor({ neverDo: [tag] }))
  const bad = d.filter((q) => q.avoid?.includes(tag))
  if (bad.length === 0) ok(`never "${tag}": not asked about ${QUESTS.filter((q) => q.avoid?.includes(tag)).map((q) => q.id).join(', ')}`)
  else fail(`never "${tag}" still asked about ${bad.map((q) => q.id).join(', ')}`)
}
const poor = coldStartDeck(profileFor({ budget: 'none', hasCar: 'no', hasPet: 'no', livesWith: 'alone' }))
const impossible = poor.filter((q) => q.requires)
if (impossible.length === 0) ok('nothing requiring money, a car, a pet or a flatmate')
else fail('asked about ' + impossible.map((q) => q.id).join(', '))

/* ------------------------------------------------- 3. every profile fills a deck */
console.log('\n3. no answers leave the deck short')

const BUDGETS = ['none', 'small', 'medium']
const FREE = ['mornings', 'afternoons', 'evenings', 'varies']
const LIVES = ['parents', 'flatmates', 'partner', 'alone']
const subsets: string[][] = []
for (let mask = 0; mask < 1 << NEVERS.length; mask += 1)
  subsets.push(NEVERS.filter((_, i) => (mask >> i) & 1))

let combos = 0
let worst = { size: Infinity, cats: 6, who: '' }
for (const budget of BUDGETS)
  for (const freeWhen of FREE)
    for (const livesWith of LIVES)
      for (const hasCar of ['yes', 'no'])
        for (const hasPet of ['yes', 'no'])
          for (const neverDo of subsets) {
            combos += 1
            const label = `${budget} ${freeWhen} ${livesWith} car:${hasCar} pet:${hasPet} never:${neverDo.join('+') || '-'}`
            const d = coldStartDeck(profileFor({ budget, freeWhen, livesWith, hasCar, hasPet, neverDo }))
            const c = new Set(d.map((q) => q.category)).size
            if (d.length < DECK_SIZE) fail(`only ${d.length} cards for ${label}`)
            if (c < CATEGORIES.length) fail(`only ${c} categories for ${label}`)
            if (d.length < worst.size || c < worst.cats) worst = { size: d.length, cats: c, who: label }
          }
ok(`${combos} combinations, worst deck ${worst.size === Infinity ? DECK_SIZE : worst.size} cards / ${worst.cats} categories`)

/* -------------------------------------------------------- 4. the swipes land */
console.log('\n4. the swipes move the ranking and nothing disappears')

const neutral = rankFor(profileFor({}))
// Say yes to everything social, no to everything in the deck's other half.
const swipes: ColdStart = {}
for (const q of deck) swipes[q.id] = q.category === 'social' ? 'more' : 'less'
const swiped = rankFor(profileFor({}, swipes))

if (neutral.length === swiped.length)
  ok(`list is still ${swiped.length} quests after ten swipes`)
else fail(`swiping changed the list length: ${neutral.length} -> ${swiped.length}`)

const passedIds = deck.filter((q) => swipes[q.id] === 'less').map((q) => q.id)
const vanished = passedIds.filter((id) => !swiped.some((r) => r.quest.id === id))
if (vanished.length === 0) ok(`${passedIds.length} passed quests are all still offered`)
else fail(`passing deleted ${vanished.join(', ')} before the app was even seen`)

const movedTop = neutral[0].quest.id !== swiped[0].quest.id
const order = neutral.map((r) => r.quest.id).join() !== swiped.map((r) => r.quest.id).join()
if (order) ok(`the order changed${movedTop ? ', including the top card' : ''}`)
else fail('ten swipes changed nothing in the ranking')

const socialBefore = neutral.findIndex((r) => r.quest.category === 'social')
const socialAfter = swiped.findIndex((r) => r.quest.category === 'social')
if (socialAfter <= socialBefore) ok(`social rose: first at #${socialBefore + 1} -> #${socialAfter + 1}`)
else fail(`said yes to social and it fell: #${socialBefore + 1} -> #${socialAfter + 1}`)

const feedback = questRecommender.initialState(profileFor({}, swipes)).feedback
if (Object.keys(feedback).length === 0) ok('no swipe is recorded as a rejection')
else fail('swipes wrote into state.feedback: ' + Object.keys(feedback).join(', '))

/* ---------------------------------------------------------- 5. skipping it */
console.log('\n5. skipping records the step without changing anything')

const skipped = questRecommender.initialState(profileFor({}, {}))
const untouched = questRecommender.initialState(profileFor({}))
if (JSON.stringify(skipped) === JSON.stringify(untouched))
  ok('an empty cold start leaves the state exactly as the answers made it')
else fail('skipping moved the starting state')

/* --------------------------------------------------------- 6. the summary */
console.log('\n6. the summary matches what actually moved')

const summary = summariseColdStart(profileFor({}), swipes)
if (summary.kept + summary.passed === deck.length)
  ok(`${summary.kept} kept, ${summary.passed} passed`)
else fail(`summary counts ${summary.kept + summary.passed} of ${deck.length}`)

if (summary.moved.length > 0) ok(`${summary.moved.length} categories moved, strongest ${summary.moved[0].category}`)
else fail('summary says nothing moved after ten swipes')

const after = questRecommender.initialState(profileFor({}, swipes))
const mismatched = summary.moved.filter((m) => Math.abs(m.after - after.taste[m.category]) > 0.0001)
if (mismatched.length === 0) ok('every reported number matches the state the app will use')
else fail('summary disagrees with the state for ' + mismatched.map((m) => m.category).join(', '))

const sorted = summary.moved.every((m, i, a) =>
  i === 0 || Math.abs(a[i - 1].after - a[i - 1].before) >= Math.abs(m.after - m.before))
if (sorted) ok('biggest movement first')
else fail('the summary is not sorted by how far each category moved')

const socialMove = summary.moved.find((m) => m.category === 'social')
if (socialMove && socialMove.after > socialMove.before) ok('social is reported as up')
else fail('social was kept ten times over and is not reported as up')
