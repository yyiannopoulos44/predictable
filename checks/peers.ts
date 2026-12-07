import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import { predictionEngine } from '../src/services/predictionService'
import { questRecommender, tasteBreakdown } from '../src/services/recommenderService'

/**
 * "People with a routine like yours loved this" is a claim about real
 * people, and the one line on the Quests screen that is not about the user.
 * It is only allowed to appear over somebody it is true of.
 *
 * Two things are separate here and the check keeps them separate: every
 * ranked quest carries a `likedByPeers` count, which is often zero, and the
 * *line* only gets said when that count reaches PEERS_NEEDED. A count of one
 * is not a claim.
 */
const { assert } = checks('peers')

/** The service's own threshold for saying it out loud. */
const PEERS_NEEDED = 2
const LINE = 'People with a routine like yours loved this.'

const today = new Date(2026, 11, 8)
const base = questRecommender.initialState(null)
const context = {
  today,
  predictions: predictionEngine.predictionsFor(today, null),
  crew: CREW,
}

console.log('\n1. the count is of people who match, and nobody else')

const mine = new Set(tasteBreakdown(base).slice(0, 2).map((t) => t.category))
const peers = CREW.filter((m) => m.routine.some((c) => mine.has(c)))
assert('somebody in the crew has a routine like this profile', peers.length > 0,
  [...mine].join(', '))
assert('and somebody in the crew does not', peers.length < CREW.length,
  `${peers.length} of ${CREW.length}`)

const ranked = questRecommender.rank(base, context)
/** The type leaves it optional, because the peer line is additive. The
    service sets it on every quest, and a missing one would be a silent
    zero on screen, so it is a failure here rather than a default. */
const counted = (r: (typeof ranked)[number]) => r.likedByPeers ?? -1
for (const r of ranked) {
  assert(`"${r.quest.id}" carries a peer count at all`, r.likedByPeers !== undefined)
  const real = peers.filter((m) => m.lovedQuests.includes(r.quest.id)).length
  const everybody = CREW.filter((m) => m.lovedQuests.includes(r.quest.id)).length
  assert(
    `"${r.quest.id}" counts only matching people`,
    counted(r) === real,
    `${counted(r)} vs ${real} (${everybody} across the whole crew)`,
  )
}

console.log('\n2. the line is said only where two of them did it')

for (const r of ranked) {
  if (r.why !== LINE) continue
  assert(
    `"${r.quest.id}" says the line and has the people for it`,
    counted(r) >= PEERS_NEEDED,
    `${counted(r)}`,
  )
  assert(
    `"${r.quest.id}" names people who actually did it`,
    peers.filter((m) => m.lovedQuests.includes(r.quest.id)).length >= PEERS_NEEDED,
  )
}

// The data has to be able to fire it. A line nothing can trigger is
// indistinguishable from a broken one.
const spoken = ranked.filter((r) => r.why === LINE)
assert('the peer line appears on some quest', spoken.length > 0, `${spoken.length} quests`)
assert(
  'and never on a quest one person did alone',
  ranked.every((r) => counted(r) >= PEERS_NEEDED || r.why !== LINE),
)

console.log('\n3. with nobody around, nobody is spoken for')

const alone = questRecommender.rank(base, { ...context, crew: [] })
assert('an empty crew counts nobody', alone.every((r) => r.likedByPeers === 0))
assert('an empty crew says the line about nobody', alone.every((r) => r.why !== LINE))
assert('and the list is still whole', alone.length === QUESTS.length)

console.log(`${peers.length} of ${CREW.length} crew match; the line is said on ${spoken.length} quests`)
