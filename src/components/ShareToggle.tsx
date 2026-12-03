type Props = {
  shared: boolean
  onToggle: () => void
  /** The line under the label, which differs by where the toggle sits. */
  hint: string
  label: string
}

/**
 * One switch, used both per quest and for the standing choice on You. Sharing
 * is a decision, so the off state says plainly that nobody can see it.
 */
export function ShareToggle({ shared, onToggle, hint, label }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={shared}
      onClick={onToggle}
      className="flex w-full items-center justify-between text-left"
    >
      <span className="pr-3">
        <span className="block text-[13px] leading-snug font-semibold">
          {label}
        </span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
          {hint}
        </span>
      </span>
      <span
        className={`grid h-6 w-10 shrink-0 items-center rounded-full px-0.5 transition-colors ${
          shared ? 'bg-accent' : 'bg-border'
        }`}
        aria-hidden
      >
        <span
          className={`h-5 w-5 rounded-full bg-surface transition-transform ${
            shared ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  )
}
