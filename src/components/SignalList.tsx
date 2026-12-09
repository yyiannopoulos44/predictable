import { Meter } from './Meter'
import type { Signal } from '../services'

/**
 * Weighted evidence, written out. One copy, shared by the prediction card
 * and the bet card: both are a model's number with its working folded away
 * behind it, and two renderers would eventually disagree about what a weight
 * looks like.
 */
export function SignalList({
  signals,
  id,
  children,
}: {
  signals: Signal[]
  id?: string
  /** A closing item, where the card has one to add. */
  children?: React.ReactNode
}) {
  return (
    <ul id={id} className="mt-3 space-y-3">
      {signals.map((signal) => (
        <li key={signal.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12px] font-semibold">{signal.label}</span>
            <span className="text-[11px] text-muted tabular-nums">
              {Math.round(signal.weight * 100)}% of the call
            </span>
          </div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            {signal.detail}
          </p>
          <Meter
            value={signal.weight * 100}
            tone="bg-accent-ink"
            className="mt-1.5 h-1"
          />
        </li>
      ))}
      {children}
    </ul>
  )
}
