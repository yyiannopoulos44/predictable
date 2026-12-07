import { useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field } from '../components/Field'
import { QuestionBlock } from '../components/QuestionBlock'
import {
  pruneHiddenAnswers,
  understandingsFor,
  type Understanding,
} from '../services'
import { useAppState } from '../store/useAppState'

type Props = {
  onDone: () => void
  onBack: () => void
}

/** Where the slider starts when the user has never answered. */
const DEFAULT_GUESS = 50

/**
 * The last thing before the app guesses anything: it says what it thinks it
 * has understood, and the user gets to call any of it wrong — which reopens
 * the answer it was read from, because a correction that does not change an
 * answer changes nothing at all.
 *
 * Then the user guesses their own predictability, so the first number the
 * model shows has something to be measured against.
 */
export function Reading({ onDone, onBack }: Props) {
  const { profile, saveAnswers, saveGuess } = useAppState()
  const live = useMemo(() => understandingsFor(profile), [profile])

  /**
   * The order the cards were in when the screen opened, held by question
   * rather than by claim: correcting an answer can swap one claim for another
   * off the same question, and it changes how sure the model is, either of
   * which would re-sort the list under the user's finger. The content
   * updates; the positions do not.
   */
  const [order] = useState(() => live.map((r) => r.question.id))
  const readings = useMemo(() => {
    // A claim off a question that was not on screen goes on the end.
    const rank = (id: string) =>
      order.indexOf(id) === -1 ? order.length : order.indexOf(id)
    return [...live].sort((a, b) => rank(a.question.id) - rank(b.question.id))
  }, [live, order])

  const [correcting, setCorrecting] = useState<string | null>(null)
  const [predictability, setPredictability] = useState(
    profile?.guess?.predictability ?? DEFAULT_GUESS,
  )
  const [ownCall, setOwnCall] = useState(profile?.guess?.ownCall ?? '')

  const correct = (value: string | string[], reading: Understanding) => {
    if (!profile) return
    saveAnswers(
      pruneHiddenAnswers({ ...profile.answers, [reading.question.id]: value }),
    )
  }

  return (
    <div className="flex min-h-full flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <button
        type="button"
        onClick={onBack}
        className="self-start text-[13px] font-semibold text-muted"
      >
        ‹ Back
      </button>

      <div className="mt-6">
        <h1 className="font-display text-[27px] leading-[1.15] font-semibold">
          What we think we understood
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Every prediction you are about to see is built on these. If one of
          them is wrong, say so now.
        </p>
      </div>

      <div className="mt-6 space-y-3">
        {readings.length === 0 && (
          <p className="text-[14px] leading-relaxed text-muted">
            Not enough answers yet to claim anything. The model will start
            from what little it has and correct itself as the days go.
          </p>
        )}

        {readings.map((reading) => {
          const open = correcting === reading.question.id
          return (
            <Card key={reading.question.id}>
              <p className="text-[15px] leading-snug font-semibold">
                {reading.statement}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {reading.basis}
              </p>

              {open ? (
                <div className="mt-4 border-t border-border pt-4">
                  <QuestionBlock
                    question={reading.question}
                    answers={profile?.answers ?? {}}
                    onChange={(value) => correct(value, reading)}
                  />
                  <button
                    type="button"
                    onClick={() => setCorrecting(null)}
                    className="mt-3 text-[13px] font-semibold text-accent-ink"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCorrecting(reading.question.id)}
                  className="mt-3 text-[13px] font-semibold text-muted underline underline-offset-4"
                >
                  That&rsquo;s wrong
                </button>
              )}
            </Card>
          )
        })}
      </div>

      <div className="mt-8 border-t border-border pt-6">
        <h2 className="font-display text-[21px] leading-tight font-semibold">
          Now your turn
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Before you see a single prediction: how predictable do you reckon you
          actually are?
        </p>

        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="self-guess"
              className="text-[14px] font-semibold"
            >
              Your own guess
            </label>
            <span className="font-display text-[28px] leading-none font-semibold tabular-nums">
              {predictability}%
            </span>
          </div>
          <input
            id="self-guess"
            type="range"
            min={0}
            max={100}
            step={1}
            value={predictability}
            onChange={(e) => setPredictability(Number(e.target.value))}
            className="mt-3 w-full accent-[var(--color-accent)]"
          />
          <div className="mt-1 flex justify-between text-[12px] text-muted">
            <span>Different every day</span>
            <span>Clockwork</span>
          </div>
        </div>

        <div className="mt-6">
          <Field
            label="And one thing you will definitely do tomorrow"
            hint="Optional. We will put it next to the model's three."
            placeholder="Coffee before anything else"
            value={ownCall}
            onChange={(e) => setOwnCall(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-auto pt-8">
        <Button
          onClick={() => {
            saveGuess({ predictability, ownCall: ownCall.trim() })
            onDone()
          }}
          className="w-full"
        >
          See what the model says
        </Button>
      </div>
    </div>
  )
}
