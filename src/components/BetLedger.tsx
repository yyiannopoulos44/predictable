import { Card } from './Card'
import { STAKE } from '../services'
import type { BetLedger as Ledger, PlacedBet } from '../services'

/**
 * The points, and where every one of them came from. Nothing here is stored:
 * the balance is the float, the days filed and the bets settled, worked out
 * on every read — so what this card shows is the whole of the arithmetic
 * rather than a total the user has to believe.
 *
 * It is the same argument as the wild card ledger one card up. A number
 * handed to somebody with no workings is the thing this app is suspicious
 * of, and that has to include its own.
 */
export function BetLedger({ ledger }: { ledger: Ledger }) {
  const settledCount = ledger.won + ledger.lost

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[13px] font-semibold">Points</h2>
        <p className="font-display text-[26px] leading-none font-semibold tabular-nums">
          {ledger.balance}
        </p>
      </div>

      <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-[12px] leading-relaxed">
        <Line label="To start with" value={ledger.opening} plain />
        <Line label="From the days you filed" value={ledger.earned} />
        {settledCount > 0 && <Line label="From bets settled" value={ledger.fromBets} />}
        {ledger.held > 0 && (
          <Line label="Riding on a bet still open" value={-ledger.held} />
        )}
      </ul>

      {settledCount > 0 && (
        <>
          <p className="mt-3 border-t border-border pt-3 text-[12px] font-semibold">
            {ledger.won} read right, {ledger.lost} read wrong.
          </p>
          <ul className="mt-2 space-y-2">
            {ledger.settled.slice(0, 6).map((row) => (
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

      {ledger.open.length > 0 && (
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
          {ledger.open.length === 1
            ? `One bet is still riding: ${ledger.open[0].memberName}, ${ledger.open[0].stake} points.`
            : `${ledger.open.length} bets are still riding, ${ledger.held} points between them.`}
        </p>
      )}

      <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
        Points come from breaking the model&rsquo;s guesses, and bets are the
        only thing that spends them. {STAKE} a bet, two or three times a week,
        on whether one of your crew does a quest. How predictable you are is a
        different number and nothing you bet can touch it.
      </p>
    </Card>
  )
}

const said = (bet: PlacedBet) =>
  bet.side === 'will' ? 'would' : 'would not'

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
