type Props = {
  /** 0–100. */
  value: number
  label: string
  size?: number
}

/** The headline number on the results screen. */
export function ScoreRing({ value, label, size = 148 }: Props) {
  const stroke = 11
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const filled = (Math.min(100, Math.max(0, value)) / 100) * circumference

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-surface-2"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          className="stroke-accent transition-[stroke-dasharray] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-display text-[42px] leading-none font-semibold tabular-nums">
            {value}
          </div>
          <div className="mt-1 text-[10px] font-semibold tracking-[0.1em] text-muted uppercase">
            {label}
          </div>
        </div>
      </div>
    </div>
  )
}
