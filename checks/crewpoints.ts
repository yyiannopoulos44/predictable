import { checks } from './harness'
import { CREW, QUESTS } from '../src/data'
import { friendForecaster } from '../src/services/friendForecast'
import { resolvesAtOn } from '../src/services/bets'
import {
  crewDayQuests,
  crewDidOn,
  crewPointsOn,
  crewWeek,
} from '../src/services/crewWeek'
import { DAY_WORTH, dayShapes } from '../src/services/dayQuests'
import { dayKey } from '../src/services/random'

/**
 * The crew's own points.
 *
 * The board has to rank Marina on something, and there is no server to ask
 * what she did. What the app has is the forecaster, so she gets a day of
 * quests like anybody else and the answer to each one is drawn from the
 * reading — the bets' own draw, not a second one that could disagree with it.
 *
 * Two things make that defensible rather than decorative, and both are
 * stated here: everybody in the app lives the same ten-point day, and the
 * percentages behind the draw are true statements about how often it comes
 * back done.
 */
const { assert } = checks('crew points')

const DAYS = 180
const stamp = (i: number) => dayKey(new Date(2026, 0, 2 + i))

console.log('\n1. everybody lives the same ten-point day')

for (let i = 0; i < DAYS; i += 1) {
  const day = stamp(i)
  const shapes = new Set<string>()
  for (const member of CREW) {
    const quests = crewDayQuests(member, day)
    const worth = quests.reduce((sum, quest) => sum + quest.worth, 0)
    assert(`${day}: ${member.name}'s day is worth ten`, worth === DAY_WORTH, `${worth}`)
    assert(
      `${day}: and it is between two quests and five`,
      quests.length >= 2 && quests.length <= 5,
      `${quests.length}`,
    )
    assert(
      `${day}: no category twice in ${member.name}'s day`,
      new Set(quests.map((q) => q.category)).size === quests.length,
      quests.map((q) => q.category).join(','),
    )
    shapes.add(
      quests
        .map((q) => q.worth)
        .sort((a, b) => a - b)
        .join('+'),
    )
  }
  // The shape belongs to the date, the quests to the person. The user's own
  // day is built on the same seed, so the whole app is living one Thursday.
  assert(`${day}: the crew are all living the same shape`, shapes.size === 1, [...shapes].join(' / '))
}

console.log('\n2. the same day is the same day')

for (let i = 0; i < 40; i += 1) {
  const day = stamp(i)
  for (const member of CREW) {
    assert(
      `${day}: ${member.name}'s day does not change between two readings`,
      crewDayQuests(member, day).map((q) => q.id).join() ===
        crewDayQuests(member, day).map((q) => q.id).join(),
    )
    assert(
      `${day}: and neither does what they did`,
      crewPointsOn(member, day) === crewPointsOn(member, day),
    )
  }
}

console.log('\n3. a day pays between nothing and ten, and the week has a ceiling')

for (let i = 0; i < DAYS; i += 1) {
  const day = stamp(i)
  for (const member of CREW) {
    const got = crewPointsOn(member, day)
    assert(`${day}: ${member.name} is inside the day`, got >= 0 && got <= DAY_WORTH, `${got}`)
    assert(
      `${day}: and what they finished is a subset of what they were asked`,
      crewDidOn(member, day).every((quest) =>
        crewDayQuests(member, day).some((q) => q.id === quest.id),
      ),
    )
  }
}

for (let i = 0; i < 60; i += 1) {
  const now = new Date(2026, 5, 1 + i, 23, 30)
  for (const member of CREW) {
    const week = crewWeek(member, now)
    assert(
      `${now.toDateString()}: ${member.name}'s week is capped at ten a day`,
      week.got <= week.days.length * DAY_WORTH,
      `${week.got} over ${week.days.length}`,
    )
    assert(
      `${now.toDateString()}: and the total is its days added up`,
      week.got === week.days.reduce((sum, day) => sum + day.got, 0),
    )
    assert(
      `${now.toDateString()}: Monday to today and no further`,
      week.days.length >= 1 && week.days.length <= 7,
      `${week.days.length}`,
    )
  }
}

console.log('\n4. the draw is the reading, not a coin flip')

// The property the whole arrangement rests on: asked over half a year, a
// quest the forecaster reads at 20% comes back done on about 20% of them.
// Resolve these by coin flip instead and every band below moves to 50.
const bands = new Map<number, { asked: number; done: number }>()
for (let i = 0; i < DAYS; i += 1) {
  const day = stamp(i)
  for (const member of CREW) {
    // Asked of the service, not worked out here. A check that draws its own
    // outcome is a check of `outcomeFor`, which the bets already hold — what
    // has to be true is that the number the card would print is the number
    // the board's own answer comes back at.
    const did = new Set(crewDidOn(member, day).map((quest) => quest.id))
    for (const quest of crewDayQuests(member, day)) {
      const chance = friendForecaster.forecast(member, quest).chance
      const band = Math.min(8, Math.floor(chance * 10))
      const seen = bands.get(band) ?? { asked: 0, done: 0 }
      seen.asked += 1
      if (did.has(quest.id)) seen.done += 1
      bands.set(band, seen)
    }
  }
}
for (const [band, seen] of [...bands].sort((a, b) => a[0] - b[0])) {
  if (seen.asked < 200) continue
  const rate = seen.done / seen.asked
  const middle = band / 10 + 0.05
  assert(
    `read at about ${Math.round(middle * 100)}%, they did it ${Math.round(rate * 100)}% of the time`,
    Math.abs(rate - middle) < 0.07,
    `${seen.done} of ${seen.asked}`,
  )
}
assert('and the readings spread over more than one band', bands.size >= 3, `${bands.size}`)

console.log('\n5. nobody else’s day is counted before the evening')

for (let i = 0; i < 30; i += 1) {
  const date = new Date(2026, 8, 1 + i)
  const day = dayKey(date)
  const resolves = resolvesAtOn(day)
  const member = CREW[i % CREW.length]

  const morning = new Date(date)
  morning.setHours(Math.floor((resolves - 60) / 60), (resolves - 60) % 60)
  const evening = new Date(date)
  evening.setHours(Math.floor((resolves + 30) / 60), (resolves + 30) % 60)

  const early = crewWeek(member, morning).days.at(-1)!
  const late = crewWeek(member, evening).days.at(-1)!

  assert(`${day}: before it resolves, ${member.name}'s today is not in`, early.counted === false)
  assert(`${day}: and it is showing nothing rather than a zero they earned`, early.got === 0)
  assert(`${day}: it still asked them for ten`, early.of === DAY_WORTH)
  assert(`${day}: after it resolves, the day is counted`, late.counted === true)
  assert(
    `${day}: and it is what their quests paid`,
    late.got === crewPointsOn(member, day),
    `${late.got} vs ${crewPointsOn(member, day)}`,
  )
}

const midweek = new Date(2026, 8, 17, 7, 0)
for (const member of CREW) {
  const week = crewWeek(member, midweek)
  assert(
    `${member.name}: every day before today is counted whatever the hour`,
    week.days.slice(0, -1).every((day) => day.counted),
  )
}

console.log('\n6. the board has something to rank')

// A week where everybody lands on the same number is a board that is really
// alphabetical, and the sample crew has to be able to avoid that.
let apart = 0
for (let i = 0; i < 30; i += 1) {
  const now = new Date(2026, 2, 2 + i * 7, 23, 30)
  const totals = CREW.map((member) => crewWeek(member, now).got)
  if (new Set(totals).size > 1) apart += 1
}
assert('the crew come out on different totals most weeks', apart >= 25, `${apart} of 30`)

assert(
  'the pool is big enough that two people rarely live the same day',
  QUESTS.length > 40 && dayShapes().length === 7,
)
