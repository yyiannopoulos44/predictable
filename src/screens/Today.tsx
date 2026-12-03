import { Button } from '../components/Button'
import { Explainer } from '../components/Explainer'
import { PredictionCard } from '../components/PredictionCard'
import { useAppState } from '../store/useAppState'

const dateLabel = (d: Date) =>
  d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

export function Today({ onCheckIn }: { onCheckIn: () => void }) {
  const { today, predictions, breakers, checkInComplete, score } =
    useAppState()

  const overall = Math.round(
    predictions.reduce((sum, p) => sum + p.confidence, 0) /
      Math.max(1, predictions.length),
  )

  return (
    <div className="flex min-h-full flex-col gap-5 px-5 pt-5 pb-8">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">
          {dateLabel(today)}
        </p>
        <h1 className="font-display mt-1.5 text-[30px] leading-[1.15] font-semibold">
          Three guesses about
          <br />
          your day.
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          The model is {overall}% sure overall. Your job is to make it wrong.
        </p>
      </header>

      <Explainer
        summary={
          <>
            Tonight&rsquo;s score is the model&rsquo;s own confidence turned
            against it. Letting a guess come true counts for what it was sure
            of; breaking it counts for the rest. Lower is harder to predict.
          </>
        }
        example={
          <>
            A guess the model is <strong>85% sure</strong> of counts{' '}
            <strong>85</strong> if it happens and <strong>15</strong> if you
            break it. Your three are averaged into one number.
          </>
        }
      />

      <ol className="space-y-3">
        {predictions.map((prediction) => (
          <li key={prediction.id}>
            <PredictionCard
              prediction={prediction}
              breakWith={breakers[prediction.id]}
            />
          </li>
        ))}
      </ol>

      <div className="mt-auto space-y-2 pt-2">
        {checkInComplete && score ? (
          <>
            <p className="text-center text-[13px] text-muted">
              You already checked in: {score.defied} of {score.total} proved
              wrong.
            </p>
            <Button variant="secondary" onClick={onCheckIn} className="w-full">
              Review today
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onCheckIn} className="w-full">
              Check in on today
            </Button>
            <p className="text-center text-[12px] leading-relaxed text-muted">
              Once a day, in the evening. Mark each one as it happened, or did
              not — you can change your mind until you see the verdict.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
