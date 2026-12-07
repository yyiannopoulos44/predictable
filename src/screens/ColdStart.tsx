import { useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { Meter } from '../components/Meter'
import { SwipeDeck } from '../components/SwipeDeck'
import {
  CATEGORY_LABELS,
  coldStartDeck,
  summariseColdStart,
  type ColdStart as Swipes,
} from '../services'
import { useAppState } from '../store/useAppState'

type Props = {
  onDone: () => void
  onBack: () => void
}

/**
 * The cold start. Before this the model has only what the user typed about
 * themselves; ten real quests are a far better first reading than a form,
 * and they double as a preview of what the app will actually ask of them.
 *
 * Nothing here is binding. A pass moves the starting taste, it does not
 * delete the quest — the user has not seen a single suggestion yet.
 */
export function ColdStart({ onDone, onBack }: Props) {
  const { profile, saveColdStart } = useAppState()
  const deck = useMemo(() => coldStartDeck(profile), [profile])
  const [swipes, setSwipes] = useState<Swipes>({})
  const [index, setIndex] = useState(0)

  const done = index >= deck.length
  const summary = useMemo(
    () => (done ? summariseColdStart(profile, swipes) : null),
    [done, profile, swipes],
  )

  const finish = (result: Swipes) => {
    saveColdStart(result)
    onDone()
  }

  return (
    <div className="flex min-h-full flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="text-[13px] font-semibold text-muted"
        >
          ‹ Back
        </button>
        <button
          type="button"
          onClick={() => finish({})}
          className="text-[13px] font-semibold text-muted"
        >
          Skip
        </button>
      </div>

      <div
        className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface-2"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${(index / deck.length) * 100}%` }}
        />
      </div>

      {done && summary ? (
        <>
          <div className="mt-6">
            <h1 className="font-display text-[27px] leading-[1.15] font-semibold">
              Here is what that told us
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              {summary.kept} kept, {summary.passed} passed. Those ten answers
              are where the model starts — everything from here on moves it
              further.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            {summary.moved.length === 0 ? (
              <p className="text-[14px] leading-relaxed text-muted">
                Nothing moved far enough to show. The model starts from your
                answers alone, and the first few days will do the rest.
              </p>
            ) : (
              summary.moved.map((m) => {
                const up = m.after > m.before
                return (
                  <div key={m.category}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[14px] font-semibold">
                        {CATEGORY_LABELS[m.category]}
                      </span>
                      <span
                        className={`text-[12px] font-semibold tabular-nums ${
                          up ? 'text-win' : 'text-lose'
                        }`}
                      >
                        {up ? '▲' : '▼'} {Math.round(m.before * 100)} →{' '}
                        {Math.round(m.after * 100)}
                      </span>
                    </div>
                    <Meter className="mt-2" value={m.after * 100} />
                  </div>
                )
              })
            )}
          </div>

          <div className="mt-auto space-y-2 pt-8">
            <Button onClick={() => finish(swipes)} className="w-full">
              Into the app
            </Button>
            <button
              type="button"
              onClick={() => {
                setSwipes({})
                setIndex(0)
              }}
              className="w-full py-2 text-[13px] font-semibold text-muted"
            >
              Go through them again
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mt-6">
            <h1 className="font-display text-[27px] leading-[1.15] font-semibold">
              Ten quick ones
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Real side quests from the app. Say whether each one sounds like
              you — swipe the card, or use the buttons. Nothing here commits
              you to anything.
            </p>
          </div>

          <div className="mt-6">
            <SwipeDeck
              quests={deck}
              index={index}
              onAnswer={(quest, keep) => {
                setSwipes((prev) => ({
                  ...prev,
                  [quest.id]: keep ? 'more' : 'less',
                }))
                setIndex((i) => i + 1)
              }}
            />
          </div>

          <p aria-live="polite" className="sr-only">
            Card {index + 1} of {deck.length}.
          </p>
        </>
      )}
    </div>
  )
}
