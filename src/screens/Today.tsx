import { BetCard } from '../components/BetCard'
import { Button } from '../components/Button'
import { Explainer } from '../components/Explainer'
import { PredictionCard } from '../components/PredictionCard'
import { WildCardPanel } from '../components/WildCardPanel'
import { useAppState } from '../store/useAppState'
import type { SelfGuess } from '../services'

const dateLabel = (d: Date) =>
  d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

export function Today({ onCheckIn }: { onCheckIn: () => void }) {
  const {
    today,
    predictions,
    breakers,
    checkInComplete,
    score,
    profile,
    bet,
    myBet,
    myBetResult,
    betLedger,
    betRefusal,
    betClockSkipped,
    placeBet,
    skipToNext,
    wildCard,
    wildCardProof,
    wildCardEarned,
    takeWildCard,
    questReview,
    reviewing,
  } = useAppState()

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

      {profile?.guess && <GuessLine guess={profile.guess} modelSays={overall} />}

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

      {/* Above the wild card, because this one closes today: the wild card
          has all week. */}
      {bet && (
        <BetCard
          bet={bet}
          mine={myBet}
          refusal={betRefusal}
          balance={betLedger.balance}
          onPlace={placeBet}
          result={myBetResult}
          onSkip={skipToNext}
          skipped={betClockSkipped}
        />
      )}

      {wildCard && (
        <WildCardPanel
          card={wildCard}
          proof={wildCardProof}
          earned={wildCardEarned}
          onTake={takeWildCard}
          review={questReview[wildCard.quest.id]}
          reviewing={reviewing[wildCard.quest.id] ?? false}
        />
      )}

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

/**
 * The user's own estimate against the model's. This is the argument the whole
 * app is making, so it sits above the predictions rather than in a footnote —
 * and it says nothing clever when the two agree.
 */
function GuessLine({
  guess,
  modelSays,
}: {
  guess: SelfGuess
  modelSays: number
}) {
  const gap = modelSays - guess.predictability
  const verdict =
    Math.abs(gap) < 8
      ? 'Close enough. You know yourself.'
      : gap > 0
        ? 'The model thinks it has you more worked out than you do.'
        : 'You rate yourself as more of a creature of habit than the model does.'

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
        You said, it says
      </h2>
      {/* The number is a predictability, and two bare percentages side by
          side do not say so. Everything else on this screen is a confidence,
          which is a different number about the same day. */}
      <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
        How predictable you are, 0 to 100 — your figure against the
        model&rsquo;s for today.
      </p>
      <div className="mt-3 flex items-end gap-4">
        <div>
          <p className="font-display text-[26px] leading-none font-semibold tabular-nums">
            {guess.predictability}%
          </p>
          <p className="mt-1 text-[12px] text-muted">your guess</p>
        </div>
        <div className="pb-1 text-[13px] text-muted">vs</div>
        <div>
          <p className="font-display text-[26px] leading-none font-semibold tabular-nums text-accent-ink">
            {modelSays}%
          </p>
          <p className="mt-1 text-[12px] text-muted">the model today</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">{verdict}</p>
      {guess.ownCall !== '' && (
        <p className="mt-3 border-t border-border pt-3 text-[13px] leading-relaxed">
          <span className="text-muted">Your own call: </span>
          {guess.ownCall}
        </p>
      )}
    </section>
  )
}
