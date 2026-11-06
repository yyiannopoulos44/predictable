/**
 * Always-on reminder that nothing here is a real prediction.
 * The assignment asks for this to be unmistakable.
 */
export function SampleDataBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap tracking-wide text-muted uppercase">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
      Sample data
    </span>
  )
}
