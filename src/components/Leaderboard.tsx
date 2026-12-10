import { Avatar } from './Avatar'
import { StreakBadge } from './StreakBadge'
import type { BoardRow } from '../services'

type Props = { rows: BoardRow[] }

/** 1st, 2nd, 3rd, 4th — including the teens, which break the pattern. */
const ordinal = (n: number) => {
  const tail = n % 100
  if (tail >= 11 && tail <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

const streakLabel = (name: string, days: number) =>
  days === 0
    ? `${name}'s run has broken.`
    : `${name} has turned up ${days} days in a row.`

/**
 * Where the crew stand, most points this week first.
 *
 * This is a league table, and the app spent seven phases refusing to draw
 * one. What makes it worth drawing is which number it ranks. It ranked
 * predictability until phase 12 and ranks the week's points now, by the
 * user's decision: ten a day for everybody, whatever their day holds, so
 * the climb is doing the things the app puts in front of you rather than
 * turning up oftenest or posting most.
 *
 * The run is printed and is not part of the order. The sentence that says
 * so used to name where the longest one sat, and the board's own order
 * decided whether that was still true — so the screen works it out rather
 * than claiming it.
 */
export function Leaderboard({ rows }: Props) {
  const shown = rows.filter((row) => row.streak !== null)
  const longest = shown.length
    ? shown.reduce((best, row) => ((row.streak ?? 0) > (best.streak ?? 0) ? row : best))
    : null

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          Standing
        </h2>
        <p className="text-[11px] font-semibold text-accent-ink">
          Points this week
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
              aria-label={`Rank ${row.rank}`}
            >
              {row.rank}
            </span>
            <Avatar initials={row.initials} mine={row.mine} size="sm" />

            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] leading-snug font-semibold">
                {row.mine ? 'You' : row.name}
              </p>
              {/* The other number about the same week, kept small and kept
                  here: printing it the same size as the points would be two
                  scores in one row with nothing saying which is the order. */}
              <p className="text-[11px] leading-snug text-muted">
                {row.predictability === null
                  ? 'Not read yet — no days filed'
                  : `${row.predictability} predictable \u00b7 ${row.days} ${
                      row.days === 1 ? 'day' : 'days'
                    }`}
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
              {row.points}
            </span>
          </li>
        ))}
      </ol>

      {/* This was eighty-five words, four facts deep. Two of them are drawn
          rather than written: "Points this week" sits in gold over the
          column, which says what the order is, and the percentage under each
          name is small and grey, which says it is not. What is left is the
          ceiling, the one row that can break it, and the run. */}
      <p className="mt-2.5 border-t border-border pt-2.5 text-[12px] leading-relaxed text-muted">
        Ten a day for everybody, seventy a full week. Only your row carries
        bets, so only it can pass seventy or fall below nothing.
        {longest &&
          (longest.rank === 1
            ? ` The longest run here is top, which the order had nothing to do with.`
            : ` A run counts for nothing in the order — the longest one here is ${ordinal(longest.rank)}.`)}
      </p>
    </section>
  )
}
