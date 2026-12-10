import { checks } from './harness'
/**
 * What the filed days are allowed to do to the model.
 *
 * The reports are collected so the quests get sharper day by day. That claim
 * is only true if folding them in actually moves the numbers, actually
 * reorders the list, and still leaves the user's own answers in charge.
 */
import {
  learnedFrom,
  questRecommender,
  dayStamp,
  type DailyReport,
  type QuestFeedback,
  type RecommenderState,
} from '../src/services'
import { QUESTS } from '../src/data'

const { assert: ok } = checks('learned')

const NOW = new Date(2026, 11, 7)
const dayAgo = (n: number) =>
  dayStamp(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n))

type QuestLine = { id: string; reaction?: QuestFeedback; shared?: boolean }

function report(daysAgo: number, quests: QuestLine[]): DailyReport {
  return {
    day: dayAgo(daysAgo),
    filedAt: Date.now(),
    predictability: 50,
    points: 6,
    outOf: 10,
    defied: 1,
    total: 3,
    predictions: [],
    quests: quests.map((q) => ({
      id: q.id,
      title: q.id,
      category: QUESTS.find((x) => x.id === q.id)!.category,
      worth: QUESTS.find((x) => x.id === q.id)!.worth,
      ofTheDay: true,
      ...(q.reaction ? { reaction: q.reaction } : {}),
      shared: q.shared === true,
    })),
    categories: [],
  }
}

const base: RecommenderState = questRecommender.initialState(null)
const movement = QUESTS.filter((q) => q.category === 'movement')
const food = QUESTS.filter((q) => q.category === 'food')

/* 1. A reaction on a filed day survives the night. ----------------------- */
{
  const after = learnedFrom(
    base,
    [report(1, [{ id: movement[0].id, reaction: 'more' }])],
    NOW,
  )
  ok(
    'a "more" from yesterday raises the category',
    after.taste.movement > base.taste.movement,
    `${base.taste.movement} -> ${after.taste.movement}`,
  )
  for (const tag of movement[0].tags) {
    ok(
      `a "more" from yesterday raises "${tag}"`,
      (after.tagAffinity[tag] ?? 0.5) > (base.tagAffinity[tag] ?? 0.5),
    )
  }
}

/* 2. Offered and left alone is its own signal. --------------------------- */
{
  const ignored = movement.slice(0, 4).map((q) => ({ id: q.id }))
  const after = learnedFrom(base, [report(1, ignored)], NOW)
  ok(
    'quests offered on a filed day and never touched push the category down',
    after.taste.movement < base.taste.movement,
    `${base.taste.movement} -> ${after.taste.movement}`,
  )
}

/* 3. Sharing counts for more than doing. --------------------------------- */
{
  const did = learnedFrom(
    base,
    [report(1, [{ id: food[0].id, reaction: 'done' }])],
    NOW,
  )
  const shared = learnedFrom(
    base,
    [report(1, [{ id: food[0].id, reaction: 'done', shared: true }])],
    NOW,
  )
  ok(
    'a shared quest moves the profile further than one merely done',
    shared.taste.food > did.taste.food,
    `${did.taste.food} vs ${shared.taste.food}`,
  )
}

/* 4. The window forgets. -------------------------------------------------- */
{
  const old = learnedFrom(
    base,
    [report(40, [{ id: movement[0].id, reaction: 'more' }])],
    NOW,
  )
  ok(
    'a report from six weeks ago changes nothing',
    old.taste.movement === base.taste.movement,
  )

  const recent = learnedFrom(
    base,
    [report(1, [{ id: movement[0].id, reaction: 'more' }])],
    NOW,
  )
  const middling = learnedFrom(
    base,
    [report(14, [{ id: movement[0].id, reaction: 'more' }])],
    NOW,
  )
  ok(
    'yesterday weighs more than a fortnight ago',
    recent.taste.movement > middling.taste.movement &&
      middling.taste.movement > base.taste.movement,
    `${base.taste.movement} < ${middling.taste.movement} < ${recent.taste.movement}`,
  )
}

/* 5. The past cannot pin a number. --------------------------------------- */
{
  const many: DailyReport[] = []
  for (let d = 1; d <= 20; d++) {
    many.push(report(d, movement.map((q) => ({ id: q.id, reaction: 'more' as const }))))
  }
  const after = learnedFrom(base, many, NOW)
  const moved = after.taste.movement - base.taste.movement
  ok(
    'twenty solid days still move a category by no more than the cap',
    moved > 0 && moved <= 0.18 + 1e-9,
    `moved ${moved.toFixed(3)}`,
  )
  ok(
    'and leave the number somewhere a reaction can still change it',
    after.taste.movement < 1 && after.taste.movement > 0,
  )
}

/* 6. The answers stay in charge. ----------------------------------------- */
{
  // The strongest thing a user can say at sign-up — "I want to break this" —
  // moves a category by 0.28. A whole history may not outweigh it.
  const asked: DailyReport[] = []
  for (let d = 1; d <= 20; d++) {
    asked.push(report(d, movement.map((q) => ({ id: q.id }))))
  }
  const after = learnedFrom(base, asked, NOW)
  ok(
    'a fortnight of silence cannot outweigh what the user answered',
    Math.abs(after.taste.movement - base.taste.movement) < 0.28,
  )
}

/* 7. It has to reorder the list, or it is decoration. --------------------- */
{
  const context = {
    today: NOW,
    predictions: [],
    profile: null,
    crew: [],
  }
  const before = questRecommender.rank(base, context).map((r) => r.quest.id)

  // A week of filing: the food quests are done and shared, the movement ones
  // are put in front of the user and ignored.
  const week: DailyReport[] = []
  for (let d = 1; d <= 7; d++) {
    week.push(
      report(d, [
        ...food.slice(0, 3).map((q) => ({
          id: q.id,
          reaction: 'done' as const,
          shared: true,
        })),
        ...movement.slice(0, 4).map((q) => ({ id: q.id })),
      ]),
    )
  }
  const after = questRecommender
    .rank(learnedFrom(base, week, NOW), context)
    .map((r) => r.quest.id)

  ok('a week of filed days reorders the suggestions', before.join() !== after.join())

  const rankOf = (ids: string[], id: string) => ids.indexOf(id)
  const climbed = food
    .slice(0, 3)
    .filter((q) => rankOf(after, q.id) < rankOf(before, q.id)).length
  ok(
    'what was done and shared climbs',
    climbed >= 2,
    `${climbed} of 3 climbed`,
  )
  const fell = movement
    .slice(0, 4)
    .filter((q) => rankOf(after, q.id) > rankOf(before, q.id)).length
  ok(
    'what was offered and ignored falls',
    fell >= 2,
    `${fell} of 4 fell`,
  )
}

/* 8. Nothing to learn from, nothing changed. ------------------------------ */
{
  ok('an empty history returns the state untouched', learnedFrom(base, [], NOW) === base)
  const gone: DailyReport = {
    ...report(1, []),
    quests: [
      {
        id: 'a-quest-that-was-deleted',
        title: 'gone',
        category: 'movement',
        worth: 3,
        ofTheDay: true,
        shared: false,
      },
    ],
  }
  const stale = learnedFrom(base, [gone], NOW)
  ok(
    'a report naming a quest that no longer exists is skipped, not fatal',
    stale.taste.movement === base.taste.movement,
  )
}
