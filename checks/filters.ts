import { checks } from './harness'
import { QUESTS, CATEGORIES } from '../src/data'
import type { Category, UserProfile } from '../src/data'
import { questRecommender } from '../src/services/recommenderService'
import { predictionEngine } from '../src/services/predictionService'

const { ok, fail } = checks('filters')

const profileFor = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: {
    // A plausible baseline, so only what a case varies is doing the work.
    studies: 'yes',
    sport: ['gym'],
    sportFreq: 'some',
    breakHabits: ['sleep'],
    appetite: 'balanced',
    ...answers,
  },
  createdAt: Date.now(),
})

const today = new Date(2026, 2, 17)
const rankFor = (profile: UserProfile) =>
  questRecommender.rank(questRecommender.initialState(profile), {
    today,
    predictions: predictionEngine.predictionsFor(today, profile),
    crew: [],
    profile,
  })

const BASE = {
  budget: 'medium',
  freeWhen: 'varies',
  livesWith: 'flatmates',
  hasCar: 'yes',
  hasPet: 'yes',
}

/* ------------------------------------------------- 1. the data gates something */
console.log('\n1. every new question and every "never" gates a real quest')

const requiresKeys = new Set<string>()
for (const q of QUESTS) for (const k of Object.keys(q.requires ?? {})) requiresKeys.add(k)
for (const key of ['budget', 'freeWhen', 'livesWith', 'hasCar', 'hasPet']) {
  if (requiresKeys.has(key)) ok(`${key} is required by at least one quest`)
  else fail(`${key} is a question nothing reads`)
}

const avoidTags = new Set(QUESTS.flatMap((q) => q.avoid ?? []))
for (const tag of ['strangers', 'spend', 'cold', 'early', 'public']) {
  if (avoidTags.has(tag)) ok(`"${tag}" rules out at least one quest`)
  else fail(`"${tag}" is an option that excludes nothing`)
}

/* ------------------------------------------------------- 2. the never list bites */
console.log('\n2. a "never" answer removes the quests it names')

for (const tag of ['strangers', 'spend', 'cold', 'early', 'public']) {
  const named = QUESTS.filter((q) => q.avoid?.includes(tag)).map((q) => q.id)
  const ranked = rankFor(profileFor({ ...BASE, neverDo: [tag] }))
  const present = named.filter((id) => ranked.some((r) => r.quest.id === id))
  if (present.length === 0) ok(`never "${tag}" removed ${named.join(', ')}`)
  else fail(`never "${tag}" left ${present.join(', ')} on the list`)
}

const all = rankFor(profileFor({ ...BASE, neverDo: ['strangers', 'spend', 'cold', 'early', 'public'] }))
const leaked = all.filter((r) => (r.quest.avoid ?? []).length > 0)
if (leaked.length === 0) ok('all five "never" answers at once leave nothing they forbid')
else fail('leaked with every never set: ' + leaked.map((r) => r.quest.id).join(', '))

/* ------------------------------------------------------------ 3. requires bites */
console.log('\n3. an impossible quest is never offered')

const cases: [string, Record<string, string>, string[]][] = [
  ['no budget', { budget: 'none' }, QUESTS.filter((q) => q.requires?.budget && !q.requires.budget.includes('none')).map((q) => q.id)],
  ['no car', { hasCar: 'no' }, QUESTS.filter((q) => q.requires?.hasCar?.includes('yes')).map((q) => q.id)],
  ['no pet', { hasPet: 'no' }, QUESTS.filter((q) => q.requires?.hasPet?.includes('yes')).map((q) => q.id)],
  ['lives alone', { livesWith: 'alone' }, QUESTS.filter((q) => q.requires?.livesWith && !q.requires.livesWith.includes('alone')).map((q) => q.id)],
  ['free afternoons only', { freeWhen: 'afternoons' }, QUESTS.filter((q) => q.requires?.freeWhen && !q.requires.freeWhen.includes('afternoons')).map((q) => q.id)],
]
for (const [name, answers, forbidden] of cases) {
  if (forbidden.length === 0) {
    fail(`"${name}" should rule something out and rules out nothing`)
    continue
  }
  const ranked = rankFor(profileFor({ ...BASE, ...answers }))
  const present = forbidden.filter((id) => ranked.some((r) => r.quest.id === id))
  if (present.length === 0) ok(`${name}: ${forbidden.join(', ')} not offered`)
  else fail(`${name} still offered ${present.join(', ')}`)
  // And the ones it does not forbid are still there.
  const keeper = QUESTS.find((q) => !q.requires && !q.avoid)!
  if (!ranked.some((r) => r.quest.id === keeper.id)) fail(`${name} lost an ungated quest`)
}

/* ------------------------------------------- 4. no profile starves the quest pool */
console.log('\n4. no combination of answers starves the list')

const BUDGETS = ['none', 'small', 'medium']
const FREE = ['mornings', 'afternoons', 'evenings', 'varies']
const LIVES = ['parents', 'flatmates', 'partner', 'alone']
const NEVERS = ['strangers', 'spend', 'cold', 'early', 'public']
// Every subset of the never list, so the worst case is actually tried.
const neverSubsets: string[][] = []
for (let mask = 0; mask < 1 << NEVERS.length; mask += 1)
  neverSubsets.push(NEVERS.filter((_, i) => (mask >> i) & 1))

let combos = 0
let worst = { count: Infinity, who: '' }
const worstCats: Record<Category, number> = Object.fromEntries(
  CATEGORIES.map((c) => [c, Infinity]),
) as Record<Category, number>

for (const budget of BUDGETS)
  for (const freeWhen of FREE)
    for (const livesWith of LIVES)
      for (const hasCar of ['yes', 'no'])
        for (const hasPet of ['yes', 'no'])
          for (const neverDo of neverSubsets) {
            combos += 1
            const label = [budget, freeWhen, livesWith, `car:${hasCar}`, `pet:${hasPet}`, `never:${neverDo.join('+') || '-'}`].join(' ')
            const ranked = rankFor(
              profileFor({ budget, freeWhen, livesWith, hasCar, hasPet, neverDo }),
            )
            if (ranked.length < worst.count) worst = { count: ranked.length, who: label }
            // Eight are shown at a time, and the head must span three categories.
            if (ranked.length < 8) fail(`only ${ranked.length} quests for ${label}`)
            const heads = new Set(ranked.slice(0, 3).map((r) => r.quest.category))
            if (heads.size < 3) fail(`head does not span three categories for ${label}`)
            for (const c of CATEGORIES) {
              const n = ranked.filter((r) => r.quest.category === c).length
              if (n < worstCats[c]) worstCats[c] = n
              if (n === 0) fail(`category ${c} empty for ${label}`)
            }
          }
ok(`${combos} combinations, smallest list ${worst.count} (${worst.who})`)
ok('fewest per category: ' + CATEGORIES.map((c) => `${c} ${worstCats[c]}`).join(', '))

/* ------------------------------------------------------- 5. the user's own words */
console.log('\n5. {area} carries the user\'s answer, and reads without one')

const templated = QUESTS.filter((q) => /\{\w+\}/.test(q.title + q.blurb))
if (templated.length === 0) fail('no quest uses a template token at all')
else ok(`${templated.length} quest(s) use a token: ${templated.map((q) => q.id).join(', ')}`)

// Each token stands for a different answer, so each is given its own.
const ANSWER_FOR: Record<string, string> = {
  area: '  Nea Smyrni ',
  studyField: ' Marine Biology ',
}
const named = rankFor(profileFor({ ...BASE, studies: 'yes', ...ANSWER_FOR }))
for (const q of templated) {
  const got = named.find((r) => r.quest.id === q.id)
  if (!got) { fail(`${q.id} not in the list, so the token cannot be checked`); continue }
  const text = got.quest.title + ' ' + got.quest.blurb
  const tokens = [...(q.title + q.blurb).matchAll(/\{(\w+)\}/g)].map((m) => m[1])
  if (/\{\w+\}/.test(text)) fail(`${q.id} still shows a raw token: ${text}`)
  else if (tokens.some((t) => !ANSWER_FOR[t]))
    fail(`${q.id} uses a token the check has no answer for: ${tokens.join(', ')}`)
  else if (!tokens.every((t) => text.includes(ANSWER_FOR[t].trim())))
    fail(`${q.id} ignored an answer: ${text}`)
  else ok(`${q.id}: ${got.quest.blurb}`)
}

const blank = rankFor(profileFor({ ...BASE, studies: 'yes' }))
for (const q of templated) {
  const got = blank.find((r) => r.quest.id === q.id)
  if (!got) continue
  const text = got.quest.title + ' ' + got.quest.blurb
  if (/\{\w+\}/.test(text)) fail(`${q.id} shows a raw token with no answer: ${text}`)
  else ok(`${q.id} without an answer: ${got.quest.blurb}`)
}

// The source data must not be mutated by templating.
const source = QUESTS.find((q) => templated.includes(q))!
if (/\{\w+\}/.test(source.blurb)) ok('QUESTS itself still holds the template')
else fail('templating wrote back into QUESTS')

/* --------------------------------------------- 6. no profile means no filtering */
console.log('\n6. the sample fallback still sees everything')
const none = questRecommender.rank(questRecommender.initialState(null), {
  today,
  predictions: predictionEngine.predictionsFor(today, null),
  crew: [],
  profile: null,
})
if (none.length === QUESTS.length) ok(`all ${QUESTS.length} quests with no profile`)
else fail(`profileless ranking dropped ${QUESTS.length - none.length} quests`)
