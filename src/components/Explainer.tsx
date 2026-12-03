import { useId, useState } from 'react'
import type { ReactNode } from 'react'

type Props = {
  /** One sentence: how the number is arrived at. */
  summary: ReactNode
  /** The same thing with numbers in it, because a rule alone rarely lands. */
  example: ReactNode
}

/**
 * "How is this calculated?" — folded away, never withheld. The same stance as
 * the evidence behind a prediction: a number the user cannot interrogate is
 * the thing this app argues against.
 */
export function Explainer({ summary, example }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="rounded-xl border border-border bg-surface-2 px-3.5 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between text-[12px] font-semibold text-accent-ink"
      >
        How is this calculated?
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
        <div id={panelId} className="mt-2.5 space-y-2">
          <p className="text-[12px] leading-relaxed text-muted">{summary}</p>
          <p className="rounded-lg bg-surface px-3 py-2 text-[12px] leading-relaxed">
            {example}
          </p>
        </div>
      )}
    </div>
  )
}
