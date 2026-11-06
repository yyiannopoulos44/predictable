import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  /** Shown under the field once the user has left it. */
  error?: string
  hint?: string
}

export function Field({ label, error, hint, className = '', ...rest }: Props) {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[13px] font-semibold">
        {label}
      </label>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-3 text-[15px] text-text placeholder:text-muted ${
          error ? 'border-lose' : 'border-border'
        }`}
        {...rest}
      />
      {error && (
        <p id={errorId} className="mt-1 text-[12px] font-medium text-lose">
          {error}
        </p>
      )}
    </div>
  )
}
