import { checks } from './harness'
import { CREW } from '../src/data'
import type { UserProfile } from '../src/data'
import { sharesByDefault, sharesStreak } from '../src/services'
import { pruneHiddenAnswers } from '../src/services/profileBuilder'

/**
 * The streak beside a name. It is a number about a person shown next to
 * other people, which is the one thing the Crew screen has refused to do
 * since phase 3, so the rules that make it allowed are the ones held here:
 * it is shown because its owner chose to, it ranks nobody, and the sample
 * data can reach every state the badge draws.
 */
const { assert } = checks('badge')

console.log('\n1. nobody is shown without choosing to be')

for (const member of CREW) {
  assert(`${member.name} has a run to show or not`, typeof member.streak === 'number')
  assert(`${member.name}'s run is not negative`, member.streak >= 0, `${member.streak}`)
  assert(`${member.name} has decided about showing it`,
    typeof member.sharesStreak === 'boolean')
}

const showing = CREW.filter((m) => m.sharesStreak)
const hiding = CREW.filter((m) => !m.sharesStreak)
assert('somebody shows theirs, so the badge appears at all', showing.length > 0,
  showing.map((m) => m.name).join(', '))
assert('somebody hides theirs, so the choice is visible in the data',
  hiding.length > 0, hiding.map((m) => m.name).join(', '))

console.log('\n2. every state the badge can draw is reachable')

// A run at zero draws faint rather than vanishing, and that state has to be
// in the data: a feature nothing can trigger is indistinguishable from a
// broken one, which is the lesson phase 3 paid for.
assert('somebody shows a run that is going', showing.some((m) => m.streak > 0),
  showing.map((m) => `${m.name} ${m.streak}`).join(', '))
assert('somebody shows a run that has broken', showing.some((m) => m.streak === 0),
  showing.map((m) => `${m.name} ${m.streak}`).join(', '))

// Both halves of the Crew screen carry names, so both have to be able to
// show a badge: the feed, and "Also in your crew".
assert(
  'somebody in the feed shows one',
  showing.some((m) => m.sharedQuests.length > 0),
)
assert(
  'and somebody with nothing posted shows one too',
  showing.some((m) => m.sharedQuests.length === 0),
)

console.log('\n3. nothing is ranked by it')

// The crew comes back alphabetical and that is the whole point. If this
// ever sorted by streak the screen would be a league table, which is what
// it was built not to be.
const alphabetical = [...CREW].map((m) => m.name).sort((a, b) => a.localeCompare(b))
const byStreak = [...CREW].sort((a, b) => b.streak - a.streak).map((m) => m.name)
assert(
  'the two orders differ, so sorting by streak would be visible',
  alphabetical.join() !== byStreak.join(),
  byStreak.join(', '),
)

console.log('\n4. the user chooses too, and starts off')

const profile = (settings?: UserProfile['settings']): UserProfile => ({
  identity: { name: 'Elena Dimou', email: 'e@example.gr', age: 23, gender: 'female' },
  answers: pruneHiddenAnswers({
    chronotype: 'morning', wake: 'early', studies: 'no', works: 'no',
    sport: ['none'], commute: 'walk', social: 'some', screen: 'mid',
    coffee: 'one', budget: 'medium', freeWhen: 'varies', livesWith: 'alone',
    hasCar: 'no', hasPet: 'no', breakHabits: ['sleep'], appetite: 'balanced',
  }),
  createdAt: 1_770_000_000_000,
  ...(settings ? { settings } : {}),
})

assert('no profile shows nothing', sharesStreak(null) === false)
assert('a profile with no settings shows nothing', sharesStreak(profile()) === false)
assert(
  'a profile from before the switch existed shows nothing',
  sharesStreak(profile({ shareQuestsByDefault: true })) === false,
)
assert(
  'turning it off keeps it off',
  sharesStreak(profile({ shareQuestsByDefault: false, shareStreak: false })) === false,
)
assert(
  'only an explicit yes turns it on',
  sharesStreak(profile({ shareQuestsByDefault: false, shareStreak: true })) === true,
)

// The two switches are separate decisions. Sharing quests must not drag the
// streak along with it, or the second switch is decoration.
assert(
  'sharing quests does not share the streak',
  sharesByDefault(profile({ shareQuestsByDefault: true, shareStreak: false })) === true &&
    sharesStreak(profile({ shareQuestsByDefault: true, shareStreak: false })) === false,
)
assert(
  'and sharing the streak does not share quests',
  sharesStreak(profile({ shareQuestsByDefault: false, shareStreak: true })) === true &&
    sharesByDefault(profile({ shareQuestsByDefault: false, shareStreak: true })) === false,
)

console.log(
  `${showing.length} of ${CREW.length} crew show a run: ${showing.map((m) => `${m.name} ${m.streak}`).join(', ')}`,
)
