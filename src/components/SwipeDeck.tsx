import { useRef, useState } from 'react'
import { CategoryChip } from './CategoryChip'
import type { Quest } from '../services'

type Props = {
  /** The whole deck. The card on top is `quests[index]`. */
  quests: Quest[]
  index: number
  onAnswer: (quest: Quest, keep: boolean) => void
}

/** How far a card has to travel before letting go counts as an answer. */
const COMMIT_PX = 72

/** How far the card is thrown once the answer is in. */
const FLY_PX = 420

/** How long the throw takes, and nothing at all when motion is turned down. */
const flightMs = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 180

/**
 * A stack of quests to answer yes or no to, before the app has anything to go
 * on. Dragging is the quick way through it, but it is never the only way:
 * every card carries two real buttons, and the left and right arrows work on
 * the card itself. A gesture nobody discovers is not an interface.
 */
export function SwipeDeck({ quests, index, onAnswer }: Props) {
  const [drag, setDrag] = useState(0)
  const [leaving, setLeaving] = useState<-1 | 0 | 1>(0)
  // State rather than a ref: the transition below is switched off mid-drag,
  // so whether a finger is down is something the render needs to know.
  const [dragging, setDragging] = useState(false)
  const startX = useRef(0)

  const quest = quests[index]
  const behind = quests.slice(index + 1, index + 3)
  if (!quest) return null

  const answer = (keep: boolean) => {
    if (leaving !== 0) return
    setLeaving(keep ? 1 : -1)
    setDrag(0)
    // Let the card clear the screen before the next one is on top. The timing
    // matches the transition below; reduced motion skips it in CSS, and the
    // wait is short enough not to feel like a pause.
    window.setTimeout(() => {
      setLeaving(0)
      onAnswer(quest, keep)
    }, flightMs())
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (leaving !== 0) return
    setDragging(true)
    startX.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    setDrag(e.clientX - startX.current)
  }

  const onPointerUp = () => {
    if (!dragging) return
    setDragging(false)
    if (Math.abs(drag) >= COMMIT_PX) answer(drag > 0)
    else setDrag(0)
  }

  const offset = leaving !== 0 ? leaving * FLY_PX : drag
  const verdict = Math.abs(drag) >= COMMIT_PX ? (drag > 0 ? 1 : -1) : 0

  return (
    <div className="relative select-none">
      {/* The cards still to come, so the deck reads as a stack. */}
      {behind.map((q, i) => (
        <div
          key={q.id}
          aria-hidden
          className="absolute inset-x-0 top-0 h-full rounded-2xl border border-border bg-surface-2"
          style={{
            transform: `translateY(${(i + 1) * 10}px) scale(${1 - (i + 1) * 0.04})`,
          }}
        />
      ))}

      <div
        role="group"
        tabIndex={0}
        aria-label={`${quest.title}. ${quest.blurb} Card ${index + 1} of ${quests.length}. Left arrow for not me, right arrow for that is me.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') answer(true)
          if (e.key === 'ArrowLeft') answer(false)
        }}
        className="relative z-10 touch-pan-y rounded-2xl border border-border bg-surface p-5"
        style={{
          transform: `translateX(${offset}px) rotate(${offset * 0.03}deg)`,
          opacity: leaving !== 0 ? 0 : 1,
          transition: dragging
            ? 'none'
            : 'transform 180ms ease-out, opacity 180ms ease-out',
        }}
      >
        <div className="flex items-center justify-between">
          <CategoryChip category={quest.category} />
          <span className="text-[12px] text-muted tabular-nums">
            {index + 1} / {quests.length}
          </span>
        </div>

        <h2 className="mt-4 font-display text-[23px] leading-tight font-semibold">
          {quest.title}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {quest.blurb}
        </p>

        <p className="mt-5 text-[12px] text-muted">
          {quest.effort === 0
            ? 'No time at all'
            : `About ${quest.effort} minutes`}
        </p>

        {/* What letting go now would mean. Text, not a colour wash. */}
        <p
          aria-hidden
          className={`mt-3 text-[13px] font-semibold ${
            verdict === 0
              ? 'text-transparent'
              : verdict === 1
                ? 'text-win'
                : 'text-lose'
          }`}
        >
          {verdict === 1 ? "✓ That's me" : verdict === -1 ? '✕ Not me' : '—'}
        </p>
      </div>

      <div className="relative z-10 mt-12 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => answer(false)}
          className="rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold transition-all active:scale-[0.98] hover:bg-surface-2"
        >
          ✕ Not me
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          className="rounded-xl border border-accent bg-surface px-4 py-3 text-sm font-semibold text-accent-ink transition-all active:scale-[0.98] hover:bg-surface-2"
        >
          ✓ That&rsquo;s me
        </button>
      </div>
    </div>
  )
}
