import { Avatar } from './Avatar'
import { StreakBadge } from './StreakBadge'
import type { BoardRow } from '../services'

type Props = { rows: BoardRow[] }

const streakLabel = (name: string, days: number) =>
  days === 0
    ? `${name}'s run has broken.`
    : `${name} has turned up ${days} days in a row.`

/**
 * Where the crew stand, least predictable first.
 *
 * This is a league table, and the app spent seven phases refusing to draw
 * one. What makes it worth drawing is the direction: you climb it by being
 * hard to read, which is the thing the whole app is about, rather than by
 * turning up most or doing the most quests. The screen says which way round
 * it goes rather than leaving somebody at the bottom to work out that they
 * are winning.
 *
 * The run is printed and is not part of the order, and the sample data is
 * arranged so that reads at a glance: the longest streak on the board is at
 * the bottom of it.
 */
export function Leaderboard({ rows }: Props) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          Standing
        </h2>
        <p className="text-[11px] font-semibold text-accent-ink">
          Less predictable is higher
        </p>
      </div>

      <ol className="mt-3 space-y-1">
        {rows.map((row) => (
          <li
            key={row.id}
            className={`flex items-center gap-2.5 rounded-xl px-2 py-2 ${
              row.mine ? 'bg-accent-soft' : ''
            }`}
          >
            <span
              className="w-5 shrink-0 text-right text-[13px] font-bold tabular-nums text-muted"
              aria-label={row.rank === null ? 'Unranked' : `Rank ${row.rank}`}
            >
              {row.rank ?? '–'}
            </span>
            <Avatar initials={row.initials} mine={row.mine} size="sm" />

            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] leading-snug font-semibold">
                {row.mine ? 'You' : row.name}
              </p>
              <p className="text-[11px] leading-snug text-muted">
                {row.predictability === null
                  ? 'No days filed yet'
                  : `over ${row.days} ${row.days === 1 ? 'day' : 'days'}`}
              </p>
            </div>

            {/* Printed, never sorted on. It is the one thing that would turn
                this back into an attendance chart. */}
            {row.streak !== null && (
              <StreakBadge
                days={row.streak}
                label={streakLabel(row.mine ? 'Your' : row.name, row.streak)}
              />
            )}

            <span className="w-10 shrink-0 text-right text-[15px] font-semibold tabular-nums">
              {row.predictability ?? '—'}
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-2.5 border-t border-border pt-2.5 text-[12px] leading-relaxed text-muted">
        The number is predictability: how well the model had the day worked
        out, averaged over the days behind it. Everybody&rsquo;s is on here.
        The run beside it is only shown by the people who chose to, and it
        counts for nothing in the order — the longest run on this board
        belongs to the person at the bottom of it.
      </p>
    </section>
  )
}
