import { QuestCard } from '../components/QuestCard'
import { useAppState } from '../store/useAppState'

const REACTION_WORD = {
  more: 'more like this',
  less: 'fewer like this',
  done: 'done',
  skipped: 'not today',
} as const

export function Quests() {
  const { quests, questFeedback, reactToQuest, lastReaction } = useAppState()

  const moved =
    lastReaction && lastReaction.from !== lastReaction.to ? lastReaction : null
  const movedTitle = moved
    ? quests.find((q) => q.quest.id === moved.questId)?.quest.title
    : null

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          Side quests
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Small ways out of your routine, ranked for you. React to any of them
          and the order changes.
        </p>
      </header>

      {/* The whole point of the recommender is that the user can see it move. */}
      <div
        aria-live="polite"
        className={
          moved
            ? 'rounded-xl border border-accent-ink/30 bg-accent-soft px-3.5 py-2.5 text-[12px] leading-relaxed'
            : 'sr-only'
        }
      >
        {moved && movedTitle && (
          <>
            <span className="font-semibold">“{movedTitle}”</span> — you said{' '}
            {REACTION_WORD[moved.feedback]}, so it moved from{' '}
            <span className="font-semibold tabular-nums">#{moved.from + 1}</span>{' '}
            to{' '}
            <span className="font-semibold tabular-nums">#{moved.to + 1}</span>.
            The rest shifted with it.
          </>
        )}
      </div>

      <ol className="space-y-3">
        {quests.map((ranked, index) => (
          <li key={ranked.quest.id}>
            <QuestCard
              rank={index + 1}
              ranked={ranked}
              reaction={questFeedback[ranked.quest.id]}
              onReact={(feedback) => reactToQuest(ranked.quest.id, feedback)}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}
