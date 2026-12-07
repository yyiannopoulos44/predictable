import { StreakIcon } from './icons'

type Props = {
  /** Days in a row. Zero draws the faint version rather than nothing. */
  days: number
  /** The whole sentence, for a screen reader and for a hover. */
  label: string
  /** Given, the badge becomes a button that opens the explanation. */
  onClick?: () => void
  /** Whether that explanation is open, for the button's state. */
  open?: boolean
}

/**
 * Days in a row, beside a name. A number this small has to carry its own
 * meaning, which is what the icon is for: a target with an arrow in it.
 *
 * A broken run draws faint rather than disappearing. A badge that vanished
 * would read as "this person does not have streaks", when what is true is
 * "this person had one and lost it" — and those are not the same thing to
 * look at.
 */
export function StreakBadge({ days, label, onClick, open }: Props) {
  const alive = days > 0
  const tone = alive
    ? 'text-accent-ink'
    : // White at 30% is what a dark screen wants; on the light theme's cream
      // it is invisible, so the ink takes the same 30% and reads as faint
      // in both.
      'text-text/30 dark:text-white/30'
  const inner = (
    <>
      <span className="h-[15px] w-[15px] shrink-0" aria-hidden>
        <StreakIcon />
      </span>
      <span className="text-[13px] leading-none font-semibold tabular-nums">
        {days}
      </span>
    </>
  )

  if (!onClick) {
    return (
      <span
        className={`inline-flex items-center gap-1 ${tone}`}
        title={label}
        aria-label={label}
        role="img"
      >
        {inner}
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1 rounded-full px-1 py-0.5 transition-all active:scale-[0.97] ${tone}`}
    >
      {inner}
    </button>
  )
}
