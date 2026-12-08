import { Avatar } from './Avatar'
import { PhotoReview } from './PhotoReview'
import { ProofButton } from './ProofButton'
import { nameList } from '../services'
import type { CrewChallenge, PhotoVerdict, QuestProof } from '../services'

type Props = {
  challenge: CrewChallenge
  /** The photo that finished it, while this page is open. */
  proof: QuestProof | undefined
  /** Whether the user has marked it done. */
  done: boolean
  onProve: (file: File) => void
  review: PhotoVerdict | undefined
  reviewing: boolean
}

/**
 * One challenge a week, put to the whole crew at once. The pair card this
 * replaces could only ever say one name; this one is addressed to everybody
 * and has to earn that by saying where the crew actually stands — which is
 * what the sentence under the title is for, and why it is on the card rather
 * than in the service's head.
 *
 * Nothing on here claims anybody joined. There is no server to ask them, and
 * the only way they would learn of it is the same way they learn anything in
 * this app: somebody shares the photo. The card says that out loud, because
 * a group challenge is exactly the feature a user would assume sends a
 * notification.
 */
export function CrewChallengePanel({
  challenge,
  proof,
  done,
  onProve,
  review,
  reviewing,
}: Props) {
  const { crew, done: already } = challenge
  const didIt = new Set(already.map((m) => m.id))
  const yetToNames = crew.filter((m) => !didIt.has(m.id)).map((m) => m.name)

  return (
    <section className="rounded-2xl border border-accent-ink/30 bg-accent-soft p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
          This week, with your crew
        </p>
        {/* The right-hand slot is the user's own state, the way it is on the
            wild card. How many it was put to is the row of faces below. */}
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          {done ? 'Done' : 'Not yet'}
        </p>
      </div>

      <div className="mt-1.5 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] leading-snug font-semibold">
            {challenge.quest.title}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {challenge.quest.blurb}
          </p>
        </div>
        {!done && (
          <ProofButton
            proof={proof}
            title={challenge.quest.title}
            onPick={onProve}
            busy={reviewing}
          />
        )}
      </div>

      {review && !review.approved && (
        <div className="mt-2.5">
          <PhotoReview verdict={review} />
        </div>
      )}

      {/* The reading, which is the whole reason this quest and not another. */}
      <p className="mt-2.5 border-t border-accent-ink/20 pt-2.5 text-[12px] leading-relaxed">
        {challenge.why}
      </p>

      <ul className="mt-2 flex flex-wrap gap-1.5">
        {crew.map((member) => (
          <li key={member.id} title={member.name}>
            <Avatar
              initials={member.initials}
              filled={didIt.has(member.id)}
              size="sm"
            />
          </li>
        ))}
      </ul>

      {/* The faces carry a fill for the ones who have done it, so the same
          thing is said in words right under them. */}
      <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
        {already.length === 0
          ? 'None of them has done this one yet.'
          : `Already done it: ${nameList(already.map((m) => m.name))}.${
              yetToNames.length > 0
                ? ` Not yet: ${nameList(yetToNames)}.`
                : ''
            }`}
      </p>

      <p className="mt-2 border-t border-accent-ink/20 pt-2 text-[12px] leading-relaxed text-muted">
        {done
          ? 'You have done it. Nobody was told: it reaches the crew only if you share the photo, from Done today.'
          : `A photo takes it on, the same as any quest, and the app looks at it first. You have until ${challenge.untilWeekday}. Nobody has been asked and nobody is waiting — they see it only if you share it.`}
      </p>
    </section>
  )
}
