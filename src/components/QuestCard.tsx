import { Card } from './Card'
import { CategoryChip } from './CategoryChip'
import { PhotoReview } from './PhotoReview'
import { ProofButton } from './ProofButton'
import type { PhotoVerdict, QuestFeedback, RankedQuest } from '../services'

type Props = {
  ranked: RankedQuest
  reaction: QuestFeedback | undefined
  onReact: (feedback: QuestFeedback) => void
  /**
   * Offers a photo. An accepted one marks the quest, which takes this card
   * off the list; a refused one leaves everything where it was and says why.
   */
  onProve: (file: File) => void
  /** What came back about the last photo offered for this quest. */
  review: PhotoVerdict | undefined
  /** That photo is still with the reviewer. */
  reviewing: boolean
}

const DISRUPTION_LABEL = ['', 'easy', 'a push', 'a real break'] as const

export function QuestCard({
  ranked,
  reaction,
  onReact,
  onProve,
  review,
  reviewing,
}: Props) {
  const { quest, why } = ranked
  const done = reaction === 'done'

  // A finished quest stays on the day it was finished on — it is part of
  // what the day came to. What is left to decide about it, the photo and
  // who sees it, lives under Done today, so the card here is the receipt
  // and nothing more.
  if (done) {
    return (
      <Card className="bg-surface-2">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-win-soft text-[12px] font-bold tabular-nums text-win"
            aria-label={`${quest.worth} points, earned`}
          >
            {quest.worth}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] leading-snug font-semibold line-through">
              {quest.title}
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">
              <span className="font-semibold text-win" aria-hidden>
                ✓
              </span>{' '}
              Done, and it paid {quest.worth}. The photo and who sees it are
              under Done today.
            </p>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="flex items-start gap-3">
        {/* The place the rank used to sit. What the user needs from a
            card is what finishing it pays, and the order they are in says
            the rest. */}
        <span
          className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-bold tabular-nums text-accent-ink"
          aria-label={`Worth ${quest.worth} points`}
        >
          {quest.worth}
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className={`text-[16px] leading-snug font-semibold ${done ? 'line-through' : ''}`}
          >
            {quest.title}
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            {quest.blurb}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <CategoryChip category={quest.category} />
            <span>{quest.effort === 0 ? 'no time' : `${quest.effort} min`}</span>
            <span aria-hidden>·</span>
            <span>{DISRUPTION_LABEL[quest.disruption]}</span>
          </div>

          {ranked.breaksToday && (
            <p className="mt-2.5 rounded-lg bg-accent-soft px-2.5 py-2 text-[12px] leading-relaxed">
              <span className="font-semibold">Breaks today&rsquo;s guess: </span>
              {ranked.breaksToday.statement}
            </p>
          )}

          <p className="mt-2.5 border-l-2 border-accent pl-2.5 text-[12px] leading-relaxed text-muted">
            {why}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {/* There is no "Did it" any more. Saying so was free, and a list of
            things people said they did is not worth showing anybody. */}
        <ProofButton
          proof={undefined}
          title={quest.title}
          onPick={onProve}
          variant="primary"
          busy={reviewing}
        />
        {review && <PhotoReview verdict={review} />}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onReact('more')}
            aria-pressed={reaction === 'more'}
            className={`rounded-xl border px-2 py-2 text-[12px] font-semibold transition-all active:scale-[0.98] ${
              reaction === 'more'
                ? 'border-accent-ink bg-accent-soft text-accent-ink'
                : 'border-border bg-surface-2 text-muted hover:text-text'
            }`}
          >
            More like this
          </button>
          <button
            type="button"
            onClick={() => onReact('less')}
            aria-pressed={reaction === 'less'}
            className={`rounded-xl border px-2 py-2 text-[12px] font-semibold transition-all active:scale-[0.98] ${
              reaction === 'less'
                ? 'border-lose bg-lose-soft text-lose'
                : 'border-border bg-surface-2 text-muted hover:text-text'
            }`}
          >
            Fewer like this
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        {/* A heart for the gesture, words for what it actually does. */}
        <button
          type="button"
          aria-pressed={reaction === 'liked'}
          onClick={() => onReact('liked')}
          className={`flex items-center gap-1.5 text-[12px] font-medium ${
            reaction === 'liked' ? 'text-accent-ink' : 'text-muted'
          }`}
        >
          <span className="h-3.5 w-3.5" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-full w-full">
              <path
                d="M12 20.5 4.3 13a4.6 4.6 0 0 1 6.5-6.5l1.2 1.2 1.2-1.2A4.6 4.6 0 1 1 19.7 13Z"
                fill={reaction === 'liked' ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          Save it for another day
        </button>

        <button
          type="button"
          onClick={() => onReact('skipped')}
          className="text-[12px] font-medium text-muted"
        >
          {reaction === 'skipped' ? 'Skipped' : 'Not today'}
        </button>
      </div>
    </Card>
  )
}
