import { Card } from '../components/Card'
import { profileService, type CrewMember } from '../services'
import { useAppState } from '../store/useAppState'

function Avatar({ initials, dim }: { initials: string; dim?: boolean }) {
  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
        dim
          ? 'bg-surface-2 text-muted'
          : 'bg-accent-soft text-accent-ink'
      }`}
      aria-hidden
    >
      {initials}
    </span>
  )
}

function Row({
  initials,
  name,
  status,
  defied,
  streak,
  highlight,
}: {
  initials: string
  name: string
  status: string
  defied: number | null
  streak: number
  highlight?: boolean
}) {
  const waiting = defied === null
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border p-3 ${
        highlight
          ? 'border-accent-ink/30 bg-accent-soft'
          : 'border-border bg-surface'
      }`}
    >
      <Avatar initials={initials} dim={waiting} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold">{name}</span>
          <span className="text-[11px] text-muted tabular-nums">
            {streak} day streak
          </span>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-muted">{status}</p>
      </div>
      <div className="shrink-0 text-right">
        {waiting ? (
          <span className="text-[12px] text-muted">—</span>
        ) : (
          <>
            <span className="text-[15px] font-semibold tabular-nums">
              {defied}/3
            </span>
            <span className="block text-[10px] text-muted">proved wrong</span>
          </>
        )}
      </div>
    </li>
  )
}

export function Crew() {
  const { score } = useAppState()
  const me = profileService.summary()
  const crew: CrewMember[] = profileService.crew()

  const checkedIn = crew.filter((c) => c.defiedToday !== null)
  const bestToday = checkedIn.length
    ? Math.max(...checkedIn.map((c) => c.defiedToday ?? 0))
    : 0

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">
          Crew
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Who managed to surprise their model today.
        </p>
      </header>

      <Card>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-muted">Best today</span>
          <span className="font-semibold tabular-nums">{bestToday} of 3</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[13px]">
          <span className="text-muted">Checked in</span>
          <span className="font-semibold tabular-nums">
            {checkedIn.length} of {crew.length}
          </span>
        </div>
      </Card>

      <ul className="space-y-2">
        <Row
          highlight
          initials={me.name.slice(0, 2).toUpperCase()}
          name={me.name}
          status={
            score
              ? `${score.verdict} ${score.predictability} predictable today.`
              : 'You have not checked in yet.'
          }
          defied={score ? score.defied : null}
          streak={score ? score.streakAfter : me.streak}
        />
        {crew.map((member) => (
          <Row
            key={member.id}
            initials={member.initials}
            name={member.name}
            status={member.status}
            defied={member.defiedToday}
            streak={member.streak}
          />
        ))}
      </ul>

      <p className="mt-auto pt-2 text-center text-[12px] leading-relaxed text-muted">
        These people are invented for the project. Nobody is being compared to
        anybody real.
      </p>
    </div>
  )
}
