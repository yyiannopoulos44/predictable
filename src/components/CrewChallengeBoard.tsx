import { Avatar } from './Avatar'
import { PhotoReview } from './PhotoReview'
import { ProofButton } from './ProofButton'
import type { CrewChallenge, PhotoVerdict, QuestProof } from '../services'

type Props = {
  challenge: CrewChallenge
  /** The user's own name and initials, for their row at the top. */
  me: { name: string; initials: string }
  proof: QuestProof | undefined
  done: boolean
  onProve: (file: File) => void
  review: PhotoVerdict | undefined
  reviewing: boolean
}

/**
 * The week's challenge as the crew screen has to put it: person by person.
 *
 * Quests shows the same challenge as a suggestion — what it is, and why this
 * one. Here the question is who is in, so the card is a list of people with
 * what is true of each of them against it. Drawing the Quests card twice
 * would be a second copy of the same page.
 *
 * "Done it" is the only state anybody but the user can be in. There is no
 * server to accept a challenge with, so nobody is ever shown as having
 * joined, said yes, or been asked — those rows say "Not yet" and mean only
 * that this person has never done this quest.
 */
export function CrewChallengeBoard({
  challenge,
  me,
  proof,
  done,
  onProve,
  review,
  reviewing,
}: Props) {
  const didIt = new Set(challenge.done.map((m) => m.id))

  return (
    <section className="rounded-2xl border border-accent-ink/30 bg-accent-soft p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
          This week, together
        </p>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          Until {challenge.untilWeekday}
        </p>
      </div>

      <p className="mt-1.5 text-[16px] leading-snug font-semibold">
        {challenge.quest.title}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-muted">
        {challenge.why}
      </p>

      <ul className="mt-3 space-y-1.5">
        <li className="flex items-center gap-2.5 rounded-xl bg-surface/60 px-2.5 py-2">
          <Avatar initials={me.initials} mine size="sm" />
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">
            {me.name}
          </p>
          {done ? (
            <span className="text-[12px] font-semibold text-accent-ink">
              Done it
            </span>
          ) : (
            <ProofButton
              proof={proof}
              title={challenge.quest.title}
              onPick={onProve}
              busy={reviewing}
            />
          )}
        </li>

        {challenge.crew.map((member) => (
          <li
            key={member.id}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2"
          >
            <Avatar
              initials={member.initials}
              filled={didIt.has(member.id)}
              size="sm"
            />
            <p className="min-w-0 flex-1 truncate text-[13px]">{member.name}</p>
            <span
              className={
                didIt.has(member.id)
                  ? 'text-[12px] font-semibold text-accent-ink'
                  : 'text-[12px] text-muted'
              }
            >
              {didIt.has(member.id) ? 'Done it' : 'Not yet'}
            </span>
          </li>
        ))}
      </ul>

      {review && !review.approved && (
        <div className="mt-2.5">
          <PhotoReview verdict={review} />
        </div>
      )}

      <p className="mt-2.5 border-t border-accent-ink/20 pt-2.5 text-[12px] leading-relaxed text-muted">
        “Done it” means this person has done this quest at some point, which is
        all the app knows. Nobody has been invited and nobody has agreed —
        there is nothing here to send a message with.
      </p>
    </section>
  )
}
