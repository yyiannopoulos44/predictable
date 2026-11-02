import type { ReactNode } from 'react'

type Props = {
  title: string
  note: string
  children?: ReactNode
}

/**
 * Stand-in body used while the shell is being built. Each of these is replaced
 * by the real screen in a later step.
 */
export function Placeholder({ title, note, children }: Props) {
  return (
    <div className="flex min-h-full flex-col gap-4 px-5 py-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{note}</p>
      </div>
      <div className="rounded-2xl border border-dashed border-border bg-surface p-5 text-sm text-muted">
        This screen is still a placeholder. The navigation, theme and frame
        around it are real.
      </div>
      {children}
    </div>
  )
}
