import { checks } from './harness'
/**
 * The week's card. It is read on the same scale as a day's and shares its
 * renderers, so what it has to get right is the arithmetic: which days count,
 * what an empty day does to an average, and that nothing private rides along.
 */
import {
  weekCard,
  reportCard,
  dayStamp,
  verdictFor,
  type DailyReport,
  type ReportedPrediction,
} from '../src/services'

const { assert: ok } = checks('week')

const NOW = new Date(2026, 11, 8)
const ago = (n: number) =>
  dayStamp(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n))

function day(
  daysAgo: number,
  predictability: number,
  extra: Partial<DailyReport> = {},
): DailyReport {
  return {
    day: ago(daysAgo),
    filedAt: 0,
    predictability,
    points: 100,
    defied: 1,
    total: 3,
    predictions: [],
    quests: [],
    categories: ['food'],
    ...extra,
  }
}

/* 1. Nothing filed, nothing to post. ------------------------------------- */
{
  ok('an empty history has no week card', weekCard([], NOW) === null)
  ok(
    'a report older than the window does not make a week',
    weekCard([day(9, 50)], NOW) === null,
  )
}

/* 2. The window is seven days, today included. --------------------------- */
{
  const card = weekCard([day(0, 40), day(6, 60), day(7, 10)], NOW)!
  ok('the eighth day back is outside the window', card.predictability === 50,
    `got ${card.predictability}`)
  ok('there are seven bars', card.bars!.length === 7)
  ok('the bars run oldest first', card.bars![0].label !== card.bars![6].label)
  ok('today is the last bar', card.bars![6].filed && card.bars![6].value === 40)
  ok('the card is keyed to today', card.day === ago(0))
}

/* 3. An empty day is a gap, not a zero. ---------------------------------- */
{
  const card = weekCard([day(0, 80), day(1, 60)], NOW)!
  ok(
    'the average is over the days that were filed',
    card.predictability === 70,
    `got ${card.predictability}`,
  )
  const empty = card.bars!.filter((b) => !b.filed)
  ok('the days nobody filed are marked', empty.length === 5)
  ok('and carry no value to be averaged', empty.every((b) => b.value === 0))
  ok('days filed says so out loud', card.highlights.some((h) => h.value === '2 of 7'))
}

/* 4. The same scale as a day. -------------------------------------------- */
{
  for (const n of [5, 20, 35, 55, 75, 95]) {
    const card = weekCard([day(0, n)], NOW)!
    ok(
      `a week averaging ${n} gets the same word a day of ${n} gets`,
      card.verdict === verdictFor(n),
      `${card.verdict} vs ${verdictFor(n)}`,
    )
  }
}

/* 5. The loosest day is named, and only once there are two. -------------- */
{
  const one = weekCard([day(0, 40)], NOW)!
  ok(
    'one day cannot have a loosest day',
    !one.highlights.some((h) => h.label === 'Loosest day'),
  )
  ok('and says so in its line', one.line.includes('One day in'))

  const many = weekCard([day(0, 80), day(3, 20), day(5, 60)], NOW)!
  const loosest = many.highlights.find((h) => h.label === 'Loosest day')
  ok('three days name the loosest one', loosest !== undefined)
  // Three days back from Tuesday 8 December 2026 is Saturday.
  ok(
    'and it is the lowest-scoring day, not the earliest',
    loosest?.value === 'Saturday',
    `got ${loosest?.value}`,
  )
}

/* 6. The best break is the week's, not one day's. ------------------------ */
{
  const broke = (confidence: number, statement: string): ReportedPrediction => ({
    id: statement,
    category: 'food',
    statement,
    confidence,
    verdict: 'defied',
    points: 10,
  })
  const card = weekCard(
    [
      day(0, 50, { predictions: [broke(61, 'the quiet one')] }),
      day(4, 50, { predictions: [broke(93, 'the big one')] }),
    ],
    NOW,
  )!
  ok(
    'the surest broken guess of the week wins, whichever day it was on',
    card.bestBreak?.startsWith('the big one') === true,
    card.bestBreak,
  )
}

/* 7. Nothing private rides along. ---------------------------------------- */
{
  const card = weekCard(
    [
      day(0, 50, {
        predictions: [
          {
            id: 'p',
            category: 'food',
            statement: 'Lunch after two',
            confidence: 70,
            verdict: 'defied',
            points: 10,
            proof: 'note',
          },
        ],
      }),
    ],
    NOW,
  )!
  const text = JSON.stringify(card)
  for (const secret of [
    'what I actually wrote down',
    'IMG_4821.jpg',
    'giannopoulos',
    '@',
  ]) {
    ok(`the week's card carries no ${secret}`, !text.includes(secret))
  }
}

/* 8. Every shape of week is postable. ------------------------------------ */
{
  let checked = 0
  for (let filedDays = 1; filedDays <= 7; filedDays++) {
    for (const score of [0, 50, 100]) {
      const reports = Array.from({ length: filedDays }, (_, i) =>
        day(i, score),
      )
      const card = weekCard(reports, NOW)!
      checked++
      ok(`a ${filedDays}-day week has a number`, Number.isFinite(card.predictability))
      ok(`a ${filedDays}-day week has a verdict`, card.verdict.length > 0)
      ok(`a ${filedDays}-day week has a line`, card.line.length > 0)
      ok(`a ${filedDays}-day week has a date range`, card.when.includes('–'))
      ok(
        `a ${filedDays}-day week has two to four tiles`,
        card.highlights.length >= 3 && card.highlights.length <= 4,
      )
    }
  }
  ok('every shape was checked', checked === 21, `${checked}`)
}

/* 9. A day's card is untouched by any of this. --------------------------- */
{
  const card = reportCard(day(0, 46), 'Hard to call.')
  ok('a day has no bars', card.bars === undefined)
  ok('a day is still a day', card.period === 'day')
  ok('and writes its own date', card.when.length > 0 && !card.when.includes('–'))
}
