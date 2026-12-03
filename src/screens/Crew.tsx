import { profileService } from '../services'
import type { Quest } from '../services'
import { useAppState } from '../store/useAppState'

function Avatar({ initials, mine }: { initials: string; mine?: boolean }) {
  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
        mine ? 'bg-accent text-accent-fg' : 'bg-accent-soft text-accent-ink'
      }`}
      aria-hidden
    >
      {initials}
    </span>
  )
}

/**
 * One person and what they chose to show. No score, no position, nothing
 * counted — a quest only appears here because somebody decided to share it.
 */
function Row({
  initials,
  name,
  status,
  quests,
  mine,
}: {
  initials: string
  name: string
  status: string
  quests: Quest[]
  mine?: boolean
}) {
  return (
    <li
      className={`rounded-2xl border p-3.5 ${
        mine ? 'border-accent-ink/30 bg-accent-soft' : 'border-border bg-surface'
      }`}
    >
      <div className="flex items-center gap-3">
        <Avatar initials={initials} mine={mine} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{name}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
            {status}
          </p>
        </div>
      </div>

      {quests.length > 0 ? (
        <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
          {quests.map((quest) => (
            <li
              key={quest.id}
              className="flex items-baseline gap-2 text-[13px] leading-snug"
            >
              <span className="text-accent-ink" aria-hidden>
                ·
              </span>
              {quest.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
          Nothing shared.
        </p>
      )}
    </li>
  )
}

export function Crew() {
  const { profile, doneToday, sharedQuests } = useAppState()
  const me = profileService.summary(profile)
  const shares = profileService.crewShares()

  const mine = doneToday.filter((quest) => sharedQuests[quest.id])

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          Crew
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          What people chose to show. No scores here, and nobody is ranked
          against anybody.
        </p>
      </header>

      <ul className="space-y-2">
        <Row
          mine
          initials={me.initials}
          name={me.name}
          status={
            mine.length > 0
              ? 'Shared by you today.'
              : 'Nothing shared yet. Finish a quest and decide.'
          }
          quests={mine}
        />
        {shares.map(({ member, quests }) => (
          <Row
            key={member.id}
            initials={member.initials}
            name={member.name}
            status={member.status}
            quests={quests}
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
