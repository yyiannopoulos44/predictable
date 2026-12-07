import { Button } from '../components/Button'
import { PredictionCard } from '../components/PredictionCard'
import { ProofPicker } from '../components/ProofPicker'
import { VerdictToggle } from '../components/VerdictToggle'
import { ChipGroup } from '../components/ChipGroup'
import type { FollowUp } from '../services'
import { useAppState } from '../store/useAppState'

type Props = {
  onFinish: () => void
  onCancel: () => void
}

export function CheckIn({ onFinish, onCancel }: Props) {
  const {
    predictions,
    breakers,
    checkIn,
    setVerdict,
    checkInComplete,
    proof,
    setProof,
    followUps,
    setFollowUp,
  } = useAppState()
  const marked = predictions.filter((p) => checkIn[p.id]).length

  return (
    <div className="flex min-h-full flex-col gap-5 px-5 pt-5 pb-8">
      <header>
        <button
          type="button"
          onClick={onCancel}
          className="text-[13px] font-semibold text-muted"
        >
          ‹ Today
        </button>
        <h1 className="font-display mt-2 text-[30px] leading-[1.15] font-semibold">
          How did today
          <br />
          actually go?
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          {marked} of {predictions.length} marked.
        </p>
      </header>

      <ol className="space-y-3">
        {predictions.map((prediction) => (
          <li key={prediction.id}>
            <PredictionCard
              prediction={prediction}
              breakWith={breakers[prediction.id]}
            >
              <VerdictToggle
                label={prediction.statement}
                value={checkIn[prediction.id]}
                onChange={(verdict) => setVerdict(prediction.id, verdict)}
              />
              {/* Some questions are only worth asking once the day can
                  answer them, and only of the verdict they follow from. */}
              {prediction.followUp &&
                checkIn[prediction.id] === prediction.followUp.when && (
                  <FollowUpBlock
                    followUp={prediction.followUp}
                    value={followUps[prediction.id]}
                    onChange={(value) => setFollowUp(prediction.id, value)}
                  />
                )}
              {/* Only a break is worth backing up, so the picker appears
                  once there is a break to back. */}
              {checkIn[prediction.id] === 'defied' && (
                <ProofPicker
                  label={`Proof for: ${prediction.statement}`}
                  proof={proof[prediction.id]}
                  onChange={(next) => setProof(prediction.id, next)}
                />
              )}
            </PredictionCard>
          </li>
        ))}
      </ol>

      <div className="mt-auto space-y-2 pt-2">
        <Button
          onClick={onFinish}
          disabled={!checkInComplete}
          className="w-full"
        >
          {checkInComplete
            ? 'See the verdict'
            : `Mark ${predictions.length - marked} more`}
        </Button>
      </div>
    </div>
  )
}

/**
 * The question held back for the evening. The answer is about today, so it
 * never reaches the profile — it moves the quest tags for this session and
 * the Quests screen says so.
 */
function FollowUpBlock({
  followUp,
  value,
  onChange,
}: {
  followUp: FollowUp
  value: string | undefined
  onChange: (value: string) => void
}) {
  const chosen = followUp.options.find((o) => o.value === value)
  return (
    <div className="mt-4 border-t border-border pt-4">
      <span className="block text-[14px] leading-snug font-semibold">
        {followUp.question}
      </span>
      <ChipGroup
        label={followUp.question}
        options={followUp.options}
        value={value}
        onChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
      />
      {chosen && (
        <p className="mt-2 text-[12px] leading-relaxed text-accent-ink">
          {chosen.nudge}
        </p>
      )}
    </div>
  )
}
