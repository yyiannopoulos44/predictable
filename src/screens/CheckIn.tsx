import { Button } from '../components/Button'
import { PredictionCard } from '../components/PredictionCard'
import { ProofPicker } from '../components/ProofPicker'
import { VerdictToggle } from '../components/VerdictToggle'
import { useAppState } from '../store/useAppState'

type Props = {
  onFinish: () => void
  onCancel: () => void
}

export function CheckIn({ onFinish, onCancel }: Props) {
  const { predictions, breakers, checkIn, setVerdict, checkInComplete, proof, setProof } =
    useAppState()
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
