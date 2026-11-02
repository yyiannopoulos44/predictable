type Props = {
  /** 0–100. */
  value: number
  /** Tailwind colour class for the fill, e.g. `bg-accent`. */
  tone?: string
  className?: string
}

/** A thin track with a filled portion. Decorative: the number is in the text. */
export function Meter({ value, tone = 'bg-accent', className = '' }: Props) {
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full bg-surface-2 ${className}`}
      aria-hidden
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${tone}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}
