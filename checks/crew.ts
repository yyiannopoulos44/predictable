import { checks } from './harness'
import { CATEGORIES, CREW, QUESTS } from '../src/data'
import { profileService } from '../src/services/profileService'

/**
 * The invented people. They are sample data, but the Crew screen makes
 * claims on their behalf — that somebody shared this, that somebody's
 * routine is like yours — so the data behind those claims has to hold.
 */
const { assert } = checks('crew')

console.log('\n1. everybody is somebody')

const ids = new Set<string>()
const byId = new Map(QUESTS.map((q) => [q.id, q]))

for (const member of CREW) {
  assert(`${member.id} is used once`, !ids.has(member.id))
  ids.add(member.id)
  assert(`${member.name} has a name`, member.name.trim().length > 0)
  assert(
    `${member.name}'s initials match their name`,
    member.initials.toLowerCase().startsWith(member.name[0].toLowerCase()),
    member.initials,
  )
  assert(`${member.name} has a line under the name`, member.status.trim().length > 0)
  assert(`${member.name} has a routine`, member.routine.length > 0)
  for (const category of member.routine) {
    assert(`${member.name}'s routine names a real category`, CATEGORIES.includes(category))
  }
}

console.log('\n2. nobody shares a quest that does not exist')

for (const member of CREW) {
  for (const id of member.lovedQuests) {
    assert(`${member.name} loves "${id}", which exists`, byId.has(id))
  }
  for (const id of member.sharedQuests) {
    assert(`${member.name} shares "${id}", which exists`, byId.has(id))
    // The screen's own rule: the recommender knows what they did, the feed
    // only shows what they decided to show. Shared without loved would be
    // somebody posting a quest they never did.
    assert(
      `${member.name} only shares what they did`,
      member.lovedQuests.includes(id),
      id,
    )
  }
}

console.log('\n3. both sides of the feed are reachable')

const shares = profileService.crewShares()
const posting = shares.filter(({ quests }) => quests.length > 0)
const quiet = shares.filter(({ quests }) => quests.length === 0)

assert('somebody has posted, so the feed is not empty', posting.length >= 2, `${posting.length}`)
assert(
  'somebody has not, so "Also in your crew" is reachable',
  quiet.length >= 1,
  `${quiet.length}`,
)
assert(
  'the shares resolve to real quests',
  shares.every(({ member, quests }) => quests.length === member.sharedQuests.length),
)

console.log('\n4. the crew is listed without ranking anybody')

const names = profileService.crew().map((m) => m.name)
assert(
  'the crew comes back alphabetical, which is the only order that is not a league table',
  names.join() === [...names].sort((a, b) => a.localeCompare(b)).join(),
  names.join(', '),
)
