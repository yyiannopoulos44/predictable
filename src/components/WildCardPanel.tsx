import { PhotoReview } from './PhotoReview'
import { ProofButton } from './ProofButton'
import { longDay } from '../services'
import type {
  PhotoVerdict,
  QuestProof,
  WildCard,
  WildCardToken,
} from '../services'

type Props = {
  card: WildCard
  /** The photo that earned it, while this page is open. */
  proof: QuestProof | undefined
  /** This week's token, once the challenge is finished. */
  earned: WildCardToken | undefined
  onTake: (file: File) => void
  /** What came back about the last photo offered for it. */
  review: PhotoVerdict | undefined
  /** That photo is still with the reviewer. */
  reviewing: boolean
}

/**
 * The week's one challenge. Before its day it is a date and nothing else:
 * knowing what is coming would let the user arrange their week around it,
 * and a challenge you have prepared for is a plan.
 *
 * It is finished the same way a quest is, with a photo. The card buys a day
 * off, which is the only thing in this app that can be spent, so taking
 * somebody's word for it would be the one place that mattered.
 */
export function WildCardPanel({
  card,
  proof,
  earned,
  onTake,
  review,
  reviewing,
}: Props) {
  const live = card.state === 'live'

  return (
    // Against the theme on purpose. Everything else on this screen is a
    // guess the user can take or leave; this is the one thing the app asks
    // for, once a week, and it should not look like the rest of the page.
    <section className="rounded-2xl border border-wild-border bg-wild-bg p-4 text-wild-text">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-wild-accent uppercase">
          Wild card
        </p>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-wild-muted uppercase">
          {earned ? 'Won' : live ? 'Today' : card.weekday}
        </p>
      </div>

      {live ? (
        <div className="mt-1.5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[16px] leading-snug font-semibold">
              {card.quest.title}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-wild-muted">
              {card.quest.blurb}
            </p>
          </div>
          {!earned && (
            <ProofButton
              proof={proof}
              title={card.quest.title}
              onPick={onTake}
              tone="wild"
              busy={reviewing}
            />
          )}
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            Something harder than usual, on {card.weekday}.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-wild-muted">
            You will not know what until it arrives. That is the point of it.
          </p>
        </>
      )}

      {/* A refusal is worth more here than anywhere: this is the one card
          that pays out, and the day off is the only thing in the app that
          can be spent. */}
      {review && !review.approved && (
        <div className="mt-2">
          <PhotoReview verdict={review} />
        </div>
      )}

      <p className="mt-2 border-t border-wild-border pt-2 text-[12px] leading-relaxed text-wild-muted">
        {earned?.spentOn ? (
          <>
            <span className="font-semibold text-wild-accent">Done.</span> The day off
            it bought was {longDay(earned.spentOn)}.
          </>
        ) : earned ? (
          <>
            <span className="font-semibold text-wild-accent">Done.</span> A day off is
            yours now — spend it on the Quests screen, any day you like.
          </>
        ) : card.first ? (
          'Your first one is waiting for you. After this week it lands on a day you do not pick.'
        ) : live ? (
          'A photo finishes it, once the app has looked at it: a day off, with no quests, and your run holds anyway.'
        ) : (
          'Finish it and you earn a day off: a day with no quests, and your run holds anyway.'
        )}
      </p>
    </section>
  )
}
