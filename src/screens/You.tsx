import { useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ShareToggle } from '../components/ShareToggle'
import { WeekPoints } from '../components/WeekPoints'
import { StreakBadge } from '../components/StreakBadge'
import { Meter } from '../components/Meter'
import {
  CATEGORY_LABELS,
  SAMPLE_DATA_NOTICE,
  answerSummary,
  longDay,
  profileService,
} from '../services'
import { useAppState } from '../store/useAppState'

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-3 py-3">
      <div className="text-[20px] leading-none font-semibold tabular-nums">
        {value}
      </div>
      <div className="mt-1.5 text-[11px] leading-tight text-muted">{label}</div>
    </div>
  )
}

/** Fourteen days of predictability, oldest on the left. */
function HistoryChart() {
  const history = [...profileService.history()].reverse()
  const average = profileService.averagePredictability()

  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[13px] font-semibold">How predictable you were</h2>
        <span className="text-[11px] text-muted tabular-nums">
          avg {average}% predictable
        </span>
      </div>

      <div className="relative mt-4 flex h-24 items-end gap-[3px]">
        {/* The average, so a bar can be read against something. */}
        <div
          className="absolute inset-x-0 border-t border-dashed border-border"
          style={{ bottom: `${average}%` }}
          aria-hidden
        />
        {history.map((day) => (
          <div
            key={day.daysAgo}
            className="relative flex-1 rounded-t-[3px] bg-accent"
            style={{ height: `${day.predictability}%` }}
            title={`${day.label}: ${day.predictability} predictable`}
          />
        ))}
      </div>

      <div className="mt-2 flex justify-between text-[10px] text-muted">
        <span>{history[0]?.label}</span>
        <span>{history[history.length - 1]?.label}</span>
      </div>
      <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
        Lower is better: a short bar is a day the model did not see coming.
      </p>
    </Card>
  )
}

type Props = {
  onEditDetails: () => void
  onEditAnswers: () => void
  /** Reopens the cold-start deck, which moves the taste bars above. */
  onSwipeAgain: () => void
  /** Reopens the model's reading of the user, and their own guess. */
  onReview: () => void
  /** Opens the week's card, which does not need today to be filed. */
  onWeek: () => void
}

export function You({
  onEditDetails,
  onEditAnswers,
  onSwipeAgain,
  onReview,
  onWeek,
}: Props) {
  const {
    profile,
    taste,
    score,
    resetProfile,
    shareByDefault,
    setShareByDefault,
    reportDays,
    streak,
    // All time, off the days actually filed: the same number the board
    // prints beside this person's name.
    lifetime,
    betWeek,
    pointsWeek,
    wildCardTokens,
    shareStreak,
    setShareStreak,
  } = useAppState()
  // Wiping the profile cannot be undone, so it takes a second tap.
  const [confirmingReset, setConfirmingReset] = useState(false)
  const me = profileService.summary(profile)
  const insights = profileService.insights(profile)
  const achievements = profileService.achievements(score)
  const week = profileService.weeklyComparison()
  const answers = answerSummary(profile)
  // The streak counts a day off as turned up for, so the line that explains
  // it has to say so once there is one. Otherwise today is in the number
  // and nothing on screen accounts for it.
  const daysBought = wildCardTokens.filter((t) => t.spentOn !== undefined).length
  const [showStreak, setShowStreak] = useState(false)
  // One sentence, used three ways: the badge's label, its hover, and what
  // tapping it opens. They cannot drift apart if there is only one of them.
  const streakLine =
    streak.days === 0
      ? 'No run yet. File tonight and it starts.'
      : `${streak.days} ${streak.days === 1 ? 'day' : 'days'} in a row. ${
          streak.today ? 'Today is in.' : 'Today is not in yet; you have until midnight.'
        } It counts the days you filed${
          daysBought > 0
            ? ` and the ${daysBought === 1 ? 'day' : `${daysBought} days`} a wild card bought`
            : ''
        }, never the sample fortnight below.`

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-[15px] font-bold text-accent-ink">
            {me.initials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="font-display truncate text-[23px] leading-tight font-semibold">
                {me.name}
              </h1>
              <StreakBadge
                days={streak.days}
                label={streakLine}
                open={showStreak}
                onClick={() => setShowStreak((open) => !open)}
              />
            </div>
            <p className="text-[13px] text-muted">
              {me.handle} · {me.daysTracked} days tracked
            </p>
          </div>
        </div>

        {/* The figure that belongs on a profile: no window on it, so it is
            the only one of the three predictabilities on this screen that
            still has something new to say after a term. The week is a card
            below, and the fortnight under that is sample data that can
            never move.

            Under the name rather than beside it. Three things in the name's
            row — name, streak, figure — left a twelve-letter name reading
            "Ni…" at 320px, and a profile card whose first job is to say who
            this is. */}
        <div className="mt-3 flex items-baseline gap-3 border-t border-border pt-3">
          <span className="font-display text-[26px] leading-none font-semibold tabular-nums">
            {lifetime.predictability === null ? '—' : `${lifetime.predictability}%`}
          </span>
          <span className="text-[12px] leading-snug text-muted">
            {lifetime.days === 0
              ? 'No days filed yet. This is your figure for all the time you use the app, and it starts tonight.'
              : `predictable, all time — over the ${lifetime.days} ${
                  lifetime.days === 1 ? 'day' : 'days'
                } you have filed`}
          </span>
        </div>

        {/* The number is small enough to be taken on trust, which is the one
            thing this app asks nobody to do. Tapping it says what it counts. */}
        {showStreak && (
          <p className="mt-2.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
            {streakLine} Best so far: {streak.best}.
          </p>
        )}
      </header>

      {wildCardTokens.length > 0 && (
        <Card>
          <h2 className="text-[13px] font-semibold">Wild cards</h2>
          <ul className="mt-2 space-y-1.5">
            {[...wildCardTokens]
              .sort((a, b) => b.earnedAt - a.earnedAt)
              .map((token) => (
                <li
                  key={token.week}
                  className="flex items-baseline justify-between gap-3 text-[12px] leading-relaxed"
                >
                  <span className="min-w-0 flex-1 truncate">{token.title}</span>
                  <span
                    className={
                      token.spentOn
                        ? 'shrink-0 text-[11px] text-muted'
                        : 'shrink-0 text-[11px] font-semibold text-accent-ink'
                    }
                  >
                    {token.spentOn ? `spent ${longDay(token.spentOn)}` : 'in hand'}
                  </span>
                </li>
              ))}
          </ul>
          <p className="mt-2.5 border-t border-border pt-2.5 text-[12px] leading-relaxed text-muted">
            One challenge a week, and each one you finish buys a day with no
            quests. Spend them from the Quests screen.
          </p>
        </Card>
      )}

      {/* The week's points, next to the week's predictability, because the
          two are the app's two numbers and keeping them apart is what stops
          either being read as the other. This one is about what was done;
          the one below is about how well the model called it. */}
      <WeekPoints quests={pointsWeek} bets={betWeek} />

      <Card>
        <h2 className="text-[13px] font-semibold">
          How predictable, this week against last
        </h2>
        <div className="mt-3 flex items-end gap-6">
          <div>
            <div className="text-[26px] leading-none font-semibold tabular-nums">
              {week.thisWeek}%
            </div>
            <div className="mt-1 text-[11px] text-muted">
              predictable this week
            </div>
          </div>
          <div>
            <div className="text-[20px] leading-none font-semibold text-muted tabular-nums">
              {week.lastWeek}%
            </div>
            <div className="mt-1 text-[11px] text-muted">
              predictable last week
            </div>
          </div>
        </div>
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
          {week.change === 0
            ? 'Exactly as predictable as the week before.'
            : week.change < 0
              ? // "Points" is what a quest pays now, so the word is kept
                // off the other number entirely rather than qualified.
                `${Math.abs(week.change)}% less predictable than the week before.`
              : `${week.change}% more predictable than the week before.`}{' '}
          {/* The two numbers on this screen are both called how predictable
              you are, and only one of them is about you rather than about
              seven days. Saying which is which here is cheaper than making
              the user work it out from two cards that do not mention each
              other. */}
          {lifetime.days === 0
            ? 'The figure at the top of this screen counts every day you file.'
            : 'The figure at the top of this screen is the other one: every day you have filed, with no window on it.'}
        </p>
      </Card>

      {reportDays > 0 && (
        <Button variant="secondary" onClick={onWeek}>
          See this week&rsquo;s card
        </Button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Stat
          label={
            week.newCategories.length === 1
              ? 'New part of your day this week'
              : 'New parts of your day this week'
          }
          value={`${week.newCategories.length}`}
        />
        <Stat
          label="Proved wrong, all time"
          value={`${Math.round(me.defyRate * 100)}%`}
        />
      </div>

      <HistoryChart />

      <section>
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          Badges
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          For range and for nerve. None of them are for turning up every day.
        </p>
        <ul className="mt-2 space-y-2">
          {achievements.map(({ achievement, earned, progress }) => (
            <li
              key={achievement.id}
              className={`rounded-2xl border p-3.5 ${
                earned
                  ? 'border-win/40 bg-win-soft'
                  : 'border-border bg-surface'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  className={`text-[14px] leading-snug font-semibold ${
                    earned ? 'text-win' : ''
                  }`}
                >
                  {achievement.title}
                </h3>
                <span
                  className={`shrink-0 text-[11px] font-semibold ${
                    earned ? 'text-win' : 'text-muted'
                  }`}
                >
                  {earned ? 'Earned' : progress ? `${progress.have}/${progress.need}` : 'Not yet'}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {achievement.detail}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          What it thinks it knows
        </h2>
        <ul className="mt-2 space-y-2">
          {insights.map((insight) => (
            <li
              key={insight.id}
              className="rounded-2xl border border-border bg-surface p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[14px] leading-snug font-semibold">
                  {insight.label}
                </h3>
                <span className="shrink-0 text-[11px] text-muted tabular-nums">
                  {Math.round(insight.strength * 100)}%
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {insight.detail}
              </p>
              <Meter value={insight.strength * 100} className="mt-2.5 h-1" />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          What you go for
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
          Shifts every time you react to a side quest.{' '}
          {reportDays === 0
            ? 'Once you file a day, it carries over to the next one.'
            : reportDays === 1
              ? 'One filed day is in these numbers too.'
              : `${reportDays} filed days are in these numbers too.`}
        </p>
        <Card className="mt-2">
          <ul className="space-y-2.5">
            {taste.map(({ category, value }) => (
              <li key={category} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-[12px] font-medium">
                  {CATEGORY_LABELS[category]}
                </span>
                <Meter value={value * 100} tone="bg-accent-ink" className="h-1.5" />
                <span className="w-8 shrink-0 text-right text-[11px] text-muted tabular-nums">
                  {Math.round(value * 100)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {answers.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
            What you told us
          </h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Everything above is built from these. Change one and the app
            changes with it.
          </p>
          <Card className="mt-2">
            <dl className="space-y-2.5">
              {answers.map((row) => (
                <div key={row.id} className="flex items-baseline gap-3">
                  <dt className="flex-1 text-[12px] leading-snug text-muted">
                    {row.label}
                  </dt>
                  <dd className="shrink-0 text-right text-[12px] font-semibold">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={onEditAnswers}>
              Edit answers
            </Button>
            <Button variant="secondary" onClick={onEditDetails}>
              Edit details
            </Button>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2">
            <Button variant="secondary" onClick={onSwipeAgain}>
              Go through the quest cards again
            </Button>
            <Button variant="secondary" onClick={onReview}>
              What the model thinks it understood
            </Button>
          </div>
        </section>
      )}

      <section>
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          Sharing
        </h2>
        <Card className="mt-2">
          <ShareToggle
            shared={shareByDefault}
            onToggle={() => setShareByDefault(!shareByDefault)}
            label="Share finished quests automatically"
            hint={
              shareByDefault
                ? 'A finished quest goes to your crew as soon as you add the photo. You can still turn any single one off.'
                : 'Off. Each finished quest stays private until you share it yourself.'
            }
          />
          <div className="mt-3 border-t border-border pt-3">
            <ShareToggle
              shared={shareStreak}
              onToggle={() => setShareStreak(!shareStreak)}
              label="Show your days in a row"
              hint={
                shareStreak
                  ? 'Your crew see the number beside your name, the way you see theirs. A broken run shows too — that is the honest half of it.'
                  : 'Off. Your crew see what you post, and not how long you have kept it up.'
              }
            />
          </div>
        </Card>
      </section>

      <section className="mt-2">
        {confirmingReset ? (
          <Card>
            <p className="text-[13px] leading-relaxed font-semibold">
              Delete your profile?
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">
              Your answers and today's check-in go with it, and there is no
              copy anywhere else.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={resetProfile}
                className="rounded-xl border border-lose bg-lose-soft px-3 py-2.5 text-[13px] font-semibold text-lose active:scale-[0.98]"
              >
                Delete it
              </button>
              <Button
                variant="secondary"
                onClick={() => setConfirmingReset(false)}
              >
                Keep it
              </Button>
            </div>
          </Card>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="w-full py-2 text-center text-[12px] font-medium text-muted underline underline-offset-2"
          >
            Delete my profile and start over
          </button>
        )}
      </section>

      <p className="mt-auto pt-2 text-center text-[12px] leading-relaxed text-muted">
        {SAMPLE_DATA_NOTICE}
      </p>
    </div>
  )
}
