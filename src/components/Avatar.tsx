/**
 * Somebody's initials in a circle. Shared by the crew board and the week's
 * group challenge so one row of faces cannot start looking unlike the other.
 *
 * `mine` fills it with the solid gold: on a screen full of invented people
 * the user needs to find themselves at a glance. `filled` says the same
 * thing for anybody — used where the row marks who has already done
 * something, and always alongside a line naming them, because nothing here
 * is signalled by colour alone.
 */
type Props = {
  initials: string
  mine?: boolean
  filled?: boolean
  size?: 'sm' | 'md'
}

export function Avatar({ initials, mine, filled, size = 'md' }: Props) {
  const box =
    size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 text-[13px]'
  const tone =
    mine || filled ? 'bg-accent text-accent-fg' : 'bg-accent-soft text-accent-ink'

  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-bold ${box} ${tone}`}
      aria-hidden
    >
      {initials}
    </span>
  )
}
