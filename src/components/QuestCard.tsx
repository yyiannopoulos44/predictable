import { Card } from './Card'
import { CategoryChip } from './CategoryChip'
import { ProofButton } from './ProofButton'
import type { QuestFeedback, RankedQuest } from '../services'

type Props = {
  rank: number
  ranked: RankedQuest
  reaction: QuestFeedback | undefined
  onReact: (feedback: QuestFeedback) => void
  /** Taking the shot marks the quest, which takes this card off the list. */
  onProve: (file: File) => void
}

const DISRUPTION_LABEL = ['', 'easy', 'a push', 'a real break'] as const

export function QuestCard({
  rank,
  ranked,
  reaction,
  onReact,
  onProve,
}: Props) {
  const { quest, why } = ranked
  const done = reaction === 'done'

  // Photographing yourself doing it is the strongest way of saying you did
  // it, so the photo marks the quest as well. Asking for the tap afterwards
  // would be asking twice for the same thing.
  const prove = (file: File) => {
    onProve(file)
    if (!done) onReact('done')
  }

  return (
    <Card className={done ? 'opacity-60' : undefined}>
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-[12px] font-bold tabular-nums"
          aria-label={`Ranked ${rank}`}
        >
          {rank}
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

        <ProofButton proof={undefined} title={quest.title} onPick={prove} />
      </div>

      <div className="mt-3 space-y-2">
        <button
          type="button"
          onClick={() => onReact('done')}
          aria-pressed={done}
          className={`w-full rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
            done
              ? 'bg-win-soft text-win'
              : 'bg-accent text-accent-fg hover:opacity-90'
          }`}
        >
          {done ? 'Done today' : 'Did it'}
        </button>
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
