import { useId, useState } from 'react'
import type { PhotoVerdict } from '../services'

type Props = { verdict: PhotoVerdict }

const MARK = { passed: '✓', failed: '✕', unjudged: '–' } as const

/**
 * The verdict in a word, for everybody rather than for a screen reader
 * alone.
 *
 * The labels are written as claims — "Big enough to show anything",
 * "Taken today" — because that is what each check is asking. On a failed
 * one that put the claim and its contradiction in the same line: "Big
 * enough to show anything — Its shortest edge is 40px", which scans as the
 * check having passed and the detail arguing with it. The glyph and the
 * colour said otherwise, and the sentence is what gets read.
 */
const WORD = {
  passed: '— passed.',
  failed: '— failed.',
  unjudged: '— not judged.',
} as const

const TONE = {
  passed: 'text-win',
  failed: 'text-lose',
  unjudged: 'text-muted',
} as const

/**
 * What the reviewer made of a photo. Folded away, never withheld — the same
 * stance as the evidence behind a prediction and the working behind the
 * score.
 *
 * It matters more here than anywhere else in the app, because this is the
 * one verdict that stops the user doing something. A refusal with no
 * reasoning is exactly what this app spends every other screen arguing
 * against, and it would be worse coming from the app itself.
 *
 * The unjudged line is printed with the rest on purpose. It is the question
 * a model will answer and this reviewer cannot, and leaving it out would
 * make the list look complete when it is not.
 */
export function PhotoReview({ verdict }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const tone = verdict.approved
    ? 'border-win/40 bg-win-soft'
    : 'border-lose/40 bg-lose-soft'

  return (
    <div className={`rounded-xl border px-3 py-2.5 ${tone}`}>
      <p className="text-[11px] font-semibold tracking-[0.08em] uppercase">
        {verdict.approved ? 'Photo accepted' : 'Photo not accepted'}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed">{verdict.summary}</p>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="mt-1.5 text-[12px] font-semibold underline underline-offset-2"
      >
        {open ? 'Hide what was checked' : 'What was checked'}
      </button>

      {open && (
        <ul id={panelId} className="mt-2 space-y-1.5">
          {verdict.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-2">
              {/* A glyph as well as a colour, like every other verdict here. */}
              <span
                className={`mt-px text-[12px] font-bold ${TONE[check.state]}`}
                aria-hidden
              >
                {MARK[check.state]}
              </span>
              <span className="min-w-0 flex-1 text-[12px] leading-relaxed">
                <span className="font-semibold">{check.label}</span>{' '}
                <span className={`font-semibold ${TONE[check.state]}`}>
                  {WORD[check.state]}
                </span>{' '}
                <span className="text-muted">{check.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
