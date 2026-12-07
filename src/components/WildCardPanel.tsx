import { Card } from './Card'
import type { WildCard } from '../services'

/**
 * The week's one challenge. Before its day it is a date and nothing else:
 * knowing what is coming would let the user arrange their week around it,
 * and a challenge you have prepared for is a plan.
 */
export function WildCardPanel({ card }: { card: WildCard }) {
  const live = card.state === 'live'

  return (
    <Card className="border-accent-ink/30 bg-accent-soft">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
          Wild card
        </p>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          {live ? 'Today' : card.weekday}
        </p>
      </div>

      {live ? (
        <>
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            {card.quest.title}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {card.quest.blurb}
          </p>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            Something harder than usual, on {card.weekday}.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            You will not know what until it arrives. That is the point of it.
          </p>
        </>
      )}

      <p className="mt-2 border-t border-accent-ink/20 pt-2 text-[12px] leading-relaxed text-muted">
        {card.first
          ? 'Your first one is waiting for you. After this week it lands on a day you do not pick.'
          : 'Finish it and you earn a day off: a day with no quests, and your run holds anyway.'}
      </p>
    </Card>
  )
}
