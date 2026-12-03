import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Card } from './Card'
import { CategoryChip } from './CategoryChip'
import { Meter } from './Meter'
import type { Prediction, RankedQuest } from '../services'

type Props = {
  prediction: Prediction
  /** The quest best aimed at breaking this one, when there is one. */
  breakWith?: RankedQuest
  /** Rendered under the reason — the check-in controls use this. */
  children?: ReactNode
}

/**
 * The heart of the app: a prediction, how sure the model is, and the evidence
 * behind it. The "why" is never hidden from the user, only folded away.
 */
export function PredictionCard({ prediction, breakWith, children }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <CategoryChip category={prediction.category} />
        <div className="text-right">
          <span className="text-[19px] leading-none font-semibold tabular-nums">
            {prediction.confidence}%
          </span>
          <span className="ml-1 text-[11px] text-muted">sure</span>
        </div>
      </div>

      <Meter value={prediction.confidence} className="mt-3" />

      <p className="mt-3 text-[17px] leading-snug font-semibold tracking-tight">
        {prediction.statement}
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
        {prediction.reason}
      </p>

      {breakWith && (
        <div className="mt-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            Break it with
          </p>
          <p className="mt-1 text-[14px] leading-snug font-semibold">
            {breakWith.quest.title}
          </p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            {breakWith.quest.blurb}
          </p>
        </div>
      )}

      {children}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="mt-3 flex w-full items-center justify-between border-t border-border pt-3 text-[12px] font-semibold text-accent-ink"
      >
        {open ? 'Hide the evidence' : 'Why does it think that?'}
        <span
          className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
            <path
              d="m6 9 6 6 6-6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      {open && (
        <ul id={panelId} className="mt-3 space-y-3">
          {prediction.signals.map((signal) => (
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
          <li className="rounded-xl bg-accent-soft px-3 py-2 text-[12px] leading-relaxed">
            <span className="font-semibold">To prove it wrong: </span>
            {prediction.defyHint}
          </li>
        </ul>
      )}
    </Card>
  )
}
