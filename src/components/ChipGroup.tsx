import type { QuestionOption } from '../services'

type Props = {
  options: QuestionOption[]
  /** A string for single choice, an array for multi. */
  value: string | string[] | undefined
  onChange: (value: string | string[]) => void
  multiple?: boolean
  label: string
}

/**
 * Tappable choices instead of a select. On a phone a native select opens a
 * wheel that hides the question; chips keep everything on screen.
 */
export function ChipGroup({
  options,
  value,
  onChange,
  multiple = false,
  label,
}: Props) {
  const selected = multiple
    ? Array.isArray(value)
      ? value
      : []
    : typeof value === 'string'
      ? [value]
      : []

  const toggle = (next: string) => {
    if (!multiple) return onChange(next)
    onChange(
      selected.includes(next)
        ? selected.filter((v) => v !== next)
        : [...selected, next],
    )
  }

  return (
    <div
      className="mt-2 flex flex-wrap gap-2"
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const isOn = selected.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggle(option.value)}
            className={`rounded-full border px-3.5 py-2 text-[13px] font-medium transition-all active:scale-[0.97] ${
              isOn
                ? 'border-accent-ink bg-accent-soft text-accent-ink'
                : 'border-border bg-surface text-muted hover:text-text'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
