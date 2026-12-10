import { Card } from './Card'
import { DAY_WORTH } from '../services'
import type { BetWeek, PlacedBet, PointsWeek } from '../services'

type Props = {
  /** What the week's quests paid, day by day. */
  quests: PointsWeek
  /** What the week's bets did to it. */
  bets: BetWeek
}

/**
 * The week, and where every point in it came from.
 *
 * This was two cards until phase 12 — a points balance with a float in it,
 * and a separate chart of how predictable the week had been. The balance is
 * gone: points are the quests' now, the quests are measured by the week, and
 * a bet moves that week rather than a purse. So there is one card, and it
 * shows the whole of the arithmetic rather than a total to be taken on
 * trust. A number handed to somebody with no workings is the thing this app
 * is suspicious of, and that has to include its own.
 */
export function WeekPoints({ quests, bets }: Props) {
  const settled = bets.won + bets.lost
  const total = quests.got + bets.net

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[13px] font-semibold">Points this week</h2>
        <p className="font-display text-[26px] leading-none font-semibold tabular-nums">
          {total}
        </p>
      </div>

      <ul className="mt-3 flex items-end gap-1.5" aria-hidden>
        {quests.days.map((day) => (
          <li key={day.day} className="flex-1">
            <div className="flex h-14 items-end">
              <div
                className={`w-full rounded-t-sm ${
                  day.live ? 'bg-accent-ink' : 'bg-accent'
                }`}
                style={{
                  height: `${Math.max(day.got === 0 ? 2 : 8, (day.got / DAY_WORTH) * 100)}%`,
                }}
              />
            </div>
            <div className="mt-1 text-center text-[10px] text-muted">
              {day.label}
            </div>
          </li>
        ))}
      </ul>

      <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-[12px] leading-relaxed">
        <Line
          label={`From quests, out of the ${quests.of} asked for`}
          value={quests.got}
          plain
        />
        {settled > 0 && <Line label="From bets settled" value={bets.net} />}
      </ul>

      {settled > 0 && (
        <>
          <p className="mt-3 border-t border-border pt-3 text-[12px] font-semibold">
            {bets.won} read right, {bets.lost} read wrong.
          </p>
          <ul className="mt-2 space-y-2">
            {bets.settled.slice(0, 6).map((row) => (
              <li
                key={row.bet.betId}
                className="flex items-baseline justify-between gap-3 text-[12px] leading-relaxed"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{row.bet.memberName}</span>
                  <span className="text-muted">
                    {' '}
                    {said(row.bet)} &middot; {row.bet.questTitle}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                    row.result.won ? 'text-win' : 'text-lose'
                  }`}
                >
                  {/* The glyph as well as the colour, as everywhere else. */}
                  <span aria-hidden>{row.result.won ? '✓ ' : '✕ '}</span>
                  {row.result.net > 0 ? '+' : ''}
                  {row.result.net}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {bets.open.length > 0 && (
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
          {bets.open.length === 1
            ? `One bet is still out: ${bets.open[0].memberName}, ${bets.open[0].worth} either way.`
            : `${bets.open.length} bets are still out, ${bets.open.reduce((sum, bet) => sum + bet.worth, 0)} between them.`}
        </p>
      )}

      {/* The ten-a-day rule, stated once in the app and here, because this
          is the card that adds the week up. Quests used to print it again
          under its own total, where the badges already showed it. The line
          about predictability being a different number went with it: this
          screen labels one card "Points this week" and the figure at the
          top "predictable, all time", and Results explains the pair. */}
      <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
        Ten a day from the quests, seventy a week. Only a bet can push you
        past that, or below nothing.
      </p>
    </Card>
  )
}

const said = (bet: PlacedBet) => (bet.side === 'will' ? 'would' : 'would not')

function Line({
  label,
  value,
  plain,
}: {
  label: string
  value: number
  plain?: boolean
}) {
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="shrink-0 font-semibold tabular-nums">
        {plain || value === 0 ? '' : value > 0 ? '+' : ''}
        {value}
      </span>
    </li>
  )
}
