import type { Verdict } from '../services'

type Props = {
  value: Verdict | undefined
  onChange: (verdict: Verdict) => void
  /** Used to tie the two buttons together for screen readers. */
  label: string
}

const OPTIONS: { verdict: Verdict; text: string; tone: string }[] = [
  {
    verdict: 'hit',
    text: 'Yeah, I did',
    // The model was right: that is the losing side of the game.
    tone: 'border-lose bg-lose-soft text-lose',
  },
  {
    verdict: 'defied',
    text: 'Proved it wrong',
    tone: 'border-win bg-win-soft text-win',
  },
]

export function VerdictToggle({ value, onChange, label }: Props) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={label}>
      {OPTIONS.map((option) => {
        const selected = value === option.verdict
        return (
          <button
            key={option.verdict}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.verdict)}
            className={`rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
              selected
                ? option.tone
                : 'border-border bg-surface-2 text-muted hover:text-text'
            }`}
          >
            {option.text}
          </button>
        )
      })}
    </div>
  )
}
