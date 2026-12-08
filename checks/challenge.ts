import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import type { CrewMember, UserProfile } from '../src/data'
import {
  challengeDone,
  crewChallengeFor,
  dayStamp,
  questRecommender,
  weekStart,
} from '../src/services'
import type { CrewChallenge, CrewReading, RankContext } from '../src/services'
import { isPossibleFor, likedReturnDay } from '../src/services/recommenderService'
import { pruneHiddenAnswers } from '../src/services/profileBuilder'

/**
 * The week's group challenge. Everything here is a claim made about real
 * people on screen — who has done it, whose routine it suits, whose run has
 * gone — so the point of this file is less that the code works and more that
 * the sample crew can actually produce all four readings. A reading nothing
 * in the data can trigger would be a sentence the user never sees, and
 * indistinguishable from one that is broken.
 */
const { assert } = checks('challenge')

const base = questRecommender.initialState(null)
const context = (today: Date, crew: CrewMember[] = CREW): RankContext => ({
  today,
  predictions: [],
  crew,
  profile: null,
})

const MONDAY = new Date(2026, 11, 7)
const day = (offset: number) =>
  new Date(MONDAY.getFullYear(), MONDAY.getMonth(), MONDAY.getDate() + offset)

console.log('\n1. one a week, and the same one all week')

const byWeek = new Map<string, string>()
const readings = new Set<CrewReading>()
const used = new Set<string>()
const all: CrewChallenge[] = []

for (let i = 0; i < 52 * 7; i++) {
  const today = day(i)
  const challenge = crewChallengeFor(base, context(today))
  if (!challenge) {
    assert(`${dayStamp(today)}: a challenge was offered at all`, false)
    continue
  }
  all.push(challenge)
  readings.add(challenge.reading)
  used.add(challenge.quest.id)

  assert(
    `${dayStamp(today)}: it belongs to this day's own week`,
    challenge.week === dayStamp(weekStart(today)),
    challenge.week,
  )
  assert(
    `${dayStamp(today)}: the week it runs to is the Sunday after`,
    challenge.until === dayStamp(day(i - ((today.getDay() + 6) % 7) + 6)),
    challenge.until,
  )
  assert(
    `${dayStamp(today)}: today is inside it`,
    dayStamp(today) >= challenge.week && dayStamp(today) <= challenge.until,
  )

  // The whole reason it is seeded by the week. A challenge the crew is meant
  // to get to together cannot become a different one on Wednesday.
  const seen = byWeek.get(challenge.week)
  const now = `${challenge.quest.id}|${challenge.reading}`
  if (seen === undefined) byWeek.set(challenge.week, now)
  else
    assert(
      `${challenge.week}: the same challenge all week long`,
      seen === now,
      `${seen} then ${now}`,
    )
}

console.log('\n2. the crew can produce all four readings')

for (const reading of [
  'catching-up',
  'first-for-everybody',
  'back-on-it',
  'common-ground',
] as CrewReading[]) {
  assert(`the sample crew can produce "${reading}"`, readings.has(reading))
}
assert('and it is choosing between quests', used.size >= 8, `${used.size}`)

// The data behind `back-on-it`, named out loud: without somebody who both
// lost their run and chose to show it, that reading is dead code.
assert(
  'somebody in the crew shares a run that has broken',
  CREW.some((m) => m.sharesStreak && m.streak === 0),
  CREW.map((m) => `${m.name} ${m.streak}${m.sharesStreak ? ' shared' : ' hidden'}`).join(', '),
)

console.log('\n3. every reading says something true of the data')

for (const challenge of all) {
  const { quest, reading, why, done } = challenge
  const didIt = CREW.filter((m) => m.lovedQuests.includes(quest.id))

  assert(
    `${quest.id}: "done" is exactly who has done it`,
    done.length === didIt.length && done.every((m) => didIt.some((d) => d.id === m.id)),
    `${done.length} against ${didIt.length}`,
  )
  assert(
    `${quest.id}: the crew it is put to is the whole crew`,
    challenge.crew.length === CREW.length,
  )
  assert(
    `${quest.id}: nobody is ranked — the crew is alphabetical`,
    challenge.crew.every(
      (m, i) => i === 0 || challenge.crew[i - 1].name.localeCompare(m.name) <= 0,
    ),
  )
  assert(
    `${quest.id}: and so are the ones who have done it`,
    done.every((m, i) => i === 0 || done[i - 1].name.localeCompare(m.name) <= 0),
  )
  assert(
    `${quest.id}: everybody named in the reason is in the crew`,
    done.every((m) => why.includes(m.name)) || reading !== 'catching-up',
  )

  if (reading === 'catching-up')
    assert(
      `${quest.id}: "catching up" needs two of them to have done it`,
      didIt.length >= 2,
      `${didIt.length}`,
    )

  if (reading === 'first-for-everybody')
    assert(
      `${quest.id}: "a first for all of you" means nobody has`,
      didIt.length === 0,
      `${didIt.length} have`,
    )

  if (reading === 'back-on-it') {
    const about = CREW.filter((m) => why.startsWith(`${m.name}'s`))
    assert(`${quest.id}: it names one person`, about.length === 1)
    const member = about[0]
    if (member) {
      assert(
        `${member.name}'s run is shown because they chose to show it`,
        member.sharesStreak,
      )
      assert(`${member.name}'s run has in fact gone`, member.streak === 0)
      assert(
        `${quest.id} is in ${member.name}'s half of the day`,
        member.routine.includes(quest.category),
        quest.category,
      )
    }
  }

  if (reading === 'common-ground') {
    const sharers = CREW.filter((m) => m.routine.includes(quest.category))
    assert(
      `${quest.id}: everybody named builds their day around ${quest.category}`,
      sharers.every((m) => why.includes(m.name)),
    )
    assert(
      `${quest.category} is the part of the day the most of them share`,
      CREW.every(
        (m) =>
          m.routine.every(
            (c) =>
              CREW.filter((o) => o.routine.includes(c)).length <= sharers.length,
          ),
      ),
    )
  }

  // Two names get "both", three or more get "all". A sentence reading
  // "Stavros and Despina all build their day" is the kind of tell that
  // says nobody read the output.
  const named = CREW.filter((m) => why.includes(m.name)).length
  if (named === 2)
    assert(`${quest.id}: two people are "both", never "all"`, !why.includes(' all '), why)
  if (named > 2)
    assert(`${quest.id}: more than two are "all", never "both"`, !why.includes('both'), why)
}

console.log('\n4. the sentence is finished, and so is the quest')

for (const challenge of all) {
  assert(
    `${challenge.quest.id}: no template token left in the title`,
    !/\{\w+\}/.test(challenge.quest.title),
    challenge.quest.title,
  )
  assert(
    `${challenge.quest.id}: nor in the blurb`,
    !/\{\w+\}/.test(challenge.quest.blurb),
  )
  assert(
    `${challenge.quest.id}: the reason is a sentence`,
    challenge.why.trim().endsWith('.') && challenge.why.length > 20,
    challenge.why,
  )
  assert(
    `${challenge.quest.id}: it names a real quest`,
    QUESTS.some((q) => q.id === challenge.quest.id),
  )
}

console.log('\n5. finishing it does not swap it for another')

// The pool deliberately leaves out the week's rest after finishing: if it
// did not, completing the challenge would quietly become a different
// challenge, in the one week it most needs to stay put.
for (let week = 0; week < 20; week++) {
  const monday = day(week * 7)
  const before = crewChallengeFor(base, context(monday))
  if (!before) continue
  const after = questRecommender.applyFeedback(
    base,
    before.quest.id,
    'done',
    monday.getTime(),
  )
  for (let d = 0; d < 7; d++) {
    const later = crewChallengeFor(after, context(day(week * 7 + d)))
    assert(
      `${before.week}: finishing it leaves it on the card`,
      later?.quest.id === before.quest.id,
      `${before.quest.id} became ${later?.quest.id}`,
    )
  }
  assert(
    `${before.week}: and it counts as done all week`,
    challengeDone(before, after),
  )
  assert(
    `${before.week}: but not in the week after`,
    !challengeDone(
      crewChallengeFor(after, context(day(week * 7 + 7))) ?? null,
      after,
    ) || crewChallengeFor(after, context(day(week * 7 + 7)))?.quest.id === before.quest.id,
  )
}

console.log('\n6. an answer the user has already given is honoured')

for (let week = 0; week < 12; week++) {
  const monday = day(week * 7)
  const first = crewChallengeFor(base, context(monday))
  if (!first) continue

  // "Fewer like this" is an answer here too, not a nudge down the page.
  const turnedDown = questRecommender.applyFeedback(
    base,
    first.quest.id,
    'less',
    monday.getTime(),
  )
  const next = crewChallengeFor(turnedDown, context(monday))
  assert(
    `${first.week}: a quest the user turned down is not put to the crew`,
    next?.quest.id !== first.quest.id,
  )

  // A saved quest is away until its day comes round, and the app should not
  // spoil its own surprise by putting it to five people.
  const saved = questRecommender.applyFeedback(
    base,
    first.quest.id,
    'liked',
    monday.getTime(),
  )
  const asleep =
    monday.getTime() < likedReturnDay(first.quest.id, monday.getTime())
  if (asleep)
    assert(
      `${first.week}: a saved quest stays saved`,
      crewChallengeFor(saved, context(monday))?.quest.id !== first.quest.id,
    )
}

console.log('\n7. never something this profile cannot do')

const profile = (answers: Record<string, string | string[]>): UserProfile => ({
  identity: { name: 'Test Person', email: 't@e.gr', age: 22, gender: 'unsaid' },
  answers: pruneHiddenAnswers(answers),
  createdAt: Date.now(),
})

const narrow = [
  profile({ studies: 'no', works: 'no', budget: 'none', car: 'no', pet: 'no' }),
  profile({ studies: 'yes', works: 'yes', workShift: 'evening', budget: 'none' }),
  profile({ studies: 'no', works: 'no', livesWith: 'alone', neverDo: ['cold', 'social'] }),
]

for (const who of narrow) {
  const state = questRecommender.initialState(who)
  for (let week = 0; week < 12; week++) {
    const today = day(week * 7)
    const challenge = crewChallengeFor(state, {
      ...context(today),
      profile: who,
    })
    if (!challenge) continue
    const original = QUESTS.find((q) => q.id === challenge.quest.id)!
    assert(
      `${challenge.week}: ${challenge.quest.id} is possible for this profile`,
      isPossibleFor(original, who),
      JSON.stringify(who.answers),
    )
  }
}

console.log('\n8. no crew, no challenge')

assert('nobody to put it to means no card', crewChallengeFor(base, context(MONDAY, [])) === null)
assert(
  'and one person is still a crew',
  crewChallengeFor(base, context(MONDAY, [CREW[0]])) !== null,
)
