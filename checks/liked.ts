import { checks } from './harness'
import { QUESTS } from '../src/data'
import { questRecommender, predictionEngine, likedReturnDay } from '../src/services'

const { assert } = checks('liked')
const ok = (condition: boolean, message: string) => assert(message, condition)

const DAY = 86_400_000
const start = new Date(2026, 11, 7)
const ctxOn = (d: Date) => ({ today: d, predictions: predictionEngine.predictionsFor(d, null), crew: [] })
const base = questRecommender.initialState(null)
const on = (st: typeof base, d: Date) => questRecommender.rank(st, ctxOn(d))
const visible = (st: typeof base, d: Date, id: string) => on(st, d).some(r => r.quest.id === id)

const target = on(base, start)[0].quest.id
const liked = questRecommender.applyFeedback(base, target, 'liked', start.getTime())

// It goes away the moment it is liked.
ok(!visible(liked, start, target), 'a liked quest stayed in the list on the day it was liked')
ok(liked.likedAt[target] === start.getTime(), 'the like was not recorded')

// It must never come back tomorrow — that is the thing this replaces.
ok(!visible(liked, new Date(start.getTime() + 1 * DAY), target), 'a liked quest came back the next day')
ok(!visible(liked, new Date(start.getTime() + 2 * DAY), target), 'a liked quest came back on day two')

// It comes back exactly once, inside the window, and stays until acted on.
let firstBack: number | null = null
for (let d = 0; d <= 20; d++) {
  const day = new Date(start.getTime() + d * DAY)
  const here = visible(liked, day, target)
  if (here && firstBack === null) firstBack = d
  if (firstBack !== null) ok(here, `day ${d}: it vanished again after coming back`)
  else ok(!here, `day ${d}: back before its day`)
}
ok(firstBack !== null, 'a liked quest never came back at all')
ok(firstBack! >= 3 && firstBack! <= 10, `came back on day ${firstBack}, outside 3–10`)

// Its return day is fixed, not re-rolled on every read.
const again = likedReturnDay(target, start.getTime())
for (let i = 0; i < 20; i++)
  ok(likedReturnDay(target, start.getTime()) === again, 'the return day moved between reads')
ok(Math.round((again - new Date(2026, 11, 7).getTime()) / DAY) === firstBack,
   'the published return day disagrees with when it actually reappeared')

// On its day it lands near the top and says why.
const backDay = new Date(start.getTime() + firstBack! * DAY)
const ranked = on(liked, backDay)
const at = ranked.findIndex(r => r.quest.id === target)
ok(at >= 0 && at < 5, `it came back at #${at + 1}, not near the top`)
ok(ranked[at].why === 'You liked this a few days ago. Here it is again.',
   `the returning reason was "${ranked[at].why}"`)

// Two likes on the same day must not return together, or it is a batch.
const pair = on(base, start).slice(0, 6).map(r => r.quest.id)
const days = pair.map(id => likedReturnDay(id, start.getTime()))
ok(new Set(days).size > 1, 'six quests liked on one day all return on the same day')

// Liking must not quietly behave like "more like this".
const more = questRecommender.applyFeedback(base, target, 'more', start.getTime())
ok(liked.taste[QUESTS.find(q => q.id === target)!.category] <
   more.taste[QUESTS.find(q => q.id === target)!.category],
   'a like moved the profile as much as "more like this"')
ok(Object.keys(liked.doneAt).length === 0, 'a like started a done-cooldown')

// Acting on it afterwards clears the like.
const done = questRecommender.applyFeedback(liked, target, 'done', backDay.getTime())
ok(done.feedback[target] === 'done', 'the like survived a later reaction')
ok(!visible(done, backDay, target), 'it stayed visible after being marked done')

// A like on one quest leaves every other alone.
const others = on(base, start).filter(r => r.quest.id !== target).map(r => r.quest.id)
const afterIds = new Set(on(liked, start).map(r => r.quest.id))
ok(others.every(id => afterIds.has(id)), 'liking one quest removed others')
ok(on(liked, start).length === QUESTS.length - 1, 'the list lost more than the liked quest')

console.log(`liked "${target}" on 7 Dec -> back on day ${firstBack}`)
console.log(`six likes on one day return on days: ${days.map(d => Math.round((d - start.getTime())/DAY)).join(', ')}`)
