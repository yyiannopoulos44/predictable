import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Explainer } from '../components/Explainer'
import { ScoreRing } from '../components/ScoreRing'
import { profileService, type ScoredPrediction } from '../services'
import { useAppState } from '../store/useAppState'

/** What the user put behind a break, in a line. */
function proofLabel(proof: NonNullable<ScoredPrediction['proof']>): string {
  if (proof.kind === 'photo') return `Backed up with a photo · half again`
  if (proof.kind === 'note')
    return proof.note
      ? `“${proof.note}” · half again`
      : 'Backed up with a note · half again'
  const friend = profileService
    .crew()
    .find((m) => m.id === proof.friendId)
  return friend
    ? `${friend.name} saw it · half again`
    : 'A friend saw it · half again'
}

function Line({ line }: { line: ScoredPrediction }) {
  const defied = line.verdict === 'defied'
  return (
    <li className="flex gap-3 border-b border-border py-3 last:border-0">
      <span
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
          defied ? 'bg-win-soft text-win' : 'bg-lose-soft text-lose'
        }`}
        aria-hidden
      >
        {defied ? '✕' : '✓'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-snug font-medium">
          {line.prediction.statement}
        </p>
        <p className="mt-0.5 text-[12px] text-muted">
          {defied ? 'Proved wrong' : 'It called it'} · it was{' '}
          {line.prediction.confidence}% sure
        </p>
        {defied && line.proof && (
          <p className="mt-1 text-[11px] leading-relaxed text-win">
            {proofLabel(line.proof)}
          </p>
        )}
      </div>
      <span
        className={`shrink-0 text-right text-[12px] font-semibold tabular-nums ${
          defied ? 'text-win' : 'text-muted'
        }`}
      >
        {line.surprise}
        <span className="block text-[10px] font-normal text-muted">
          {defied ? 'surprise' : 'as called'}
        </span>
      </span>
    </li>
  )
}

export function Results({
  onDone,
  onFiled,
}: {
  onDone: () => void
  /** Where the user lands once the day is filed: the card they can share. */
  onFiled: () => void
}) {
  const {
    score,
    resetCheckIn,
    profile,
    reportState,
    submitReport,
    dayPoints,
    dayWorth,
  } = useAppState()
  const average = profileService.averagePredictability()

  if (!score) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] text-muted">
          There is nothing to score until you have marked all three.
        </p>
        <Button onClick={onDone}>Back to today</Button>
      </div>
    )
  }

  const diff = score.predictability - average

  return (
    <div className="flex min-h-full flex-col gap-5 px-5 pt-5 pb-8">
      <div className="flex flex-col items-center pt-2 text-center">
        <ScoreRing value={score.predictability} label="Predictability" />
        <h1 className="font-display mt-5 text-[32px] leading-tight font-semibold">
          {score.verdict}
        </h1>
        <p className="mt-1.5 max-w-[17rem] text-[14px] leading-relaxed text-muted">
          {score.blurb}
        </p>
      </div>

      <Explainer
        summary={
          <>
            Each guess counts for how sure the model was when it came true,
            and for the remainder when you broke it. The three are averaged.
            Points are a separate number, and they come from the quests.
          </>
        }
        example={
          <>
            {score.lines.map((line, i) => (
              <span key={line.prediction.id}>
                {i > 0 && ' + '}
                <strong>
                  {line.verdict === 'hit'
                    ? line.prediction.confidence
                    : 100 - line.prediction.confidence}
                </strong>
                <span className="text-muted">
                  {' '}
                  ({line.prediction.confidence}%{' '}
                  {line.verdict === 'hit' ? 'came true' : 'broken'})
                </span>
              </span>
            ))}
            {' = '}
            <strong>{score.predictability}</strong> once averaged.
          </>
        }
      />

      {profile?.guess && (
        <Card>
          <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
            Against your own guess
          </h2>
          <div className="mt-3 flex items-end gap-4">
            <div>
              <p className="font-display text-[26px] leading-none font-semibold tabular-nums">
                {profile.guess.predictability}%
              </p>
              <p className="mt-1 text-[12px] text-muted">you said</p>
            </div>
            <div className="pb-1 text-[13px] text-muted">vs</div>
            <div>
              <p className="font-display text-[26px] leading-none font-semibold tabular-nums text-accent-ink">
                {score.predictability}%
              </p>
              <p className="mt-1 text-[12px] text-muted">today</p>
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            {guessVerdict(profile.guess.predictability, score.predictability)}
          </p>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-muted">Proved wrong today</span>
          <span className="font-semibold tabular-nums">
            {score.defied} of {score.total}
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[13px]">
          <span className="text-muted">Your 14-day average</span>
          <span className="font-semibold tabular-nums">{average}</span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[13px]">
          <span className="text-muted">Points from today’s quests</span>
          <span className="font-semibold tabular-nums">
            {dayPoints} of {dayWorth}
          </span>
        </div>
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-muted">
          {diff === 0
            ? 'Exactly as predictable as usual.'
            : diff < 0
              ? // Not "points": those are the quests' now, and this
                // screen prints both numbers within a thumb of each other.
                `${Math.abs(diff)}% less predictable than your average.`
              : `${diff}% more predictable than your average.`}
        </p>
      </Card>

      <section>
        <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
          Line by line
        </h2>
        <ul className="mt-1">
          {score.lines.map((line) => (
            <Line key={line.prediction.id} line={line} />
          ))}
        </ul>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          The number on each line is how surprising it was: breaking a 90%
          guess is a 90, and the model calling a 55% right is a 45. They are
          what your predictability is the average of. Points are a different
          thing and come from the quests, so backing a break up moves your
          badges and never your score.
        </p>
      </section>

      <div className="mt-auto space-y-2 pt-2">
        {reportState === 'filed' ? (
          <Button onClick={onFiled} className="w-full">
            See today&rsquo;s card
          </Button>
        ) : (
          <Button
            onClick={submitReport}
            disabled={reportState === 'sending'}
            className="w-full"
          >
            {reportState === 'sending'
              ? 'Filing today…'
              : 'Submit your daily report'}
          </Button>
        )}
        <p className="text-center text-[12px] leading-relaxed text-muted">
          {reportState === 'filed'
            ? 'Today is filed. The model has it from here.'
            : 'Everything today — what it guessed, what you did about it, which side quests you took — goes to your profile. You will not see it again; it is what makes tomorrow’s quests sharper.'}
        </p>
        <Button variant="secondary" onClick={onDone} className="w-full">
          Done
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            resetCheckIn()
            onDone()
          }}
          className="w-full"
        >
          Clear today and start over
        </Button>
      </div>
    </div>
  )
}

/**
 * One day is one day: the line says so rather than pretending a single
 * check-in settles the question.
 */
function guessVerdict(guessed: number, actual: number): string {
  const gap = actual - guessed
  if (Math.abs(gap) < 8)
    return 'You called it. One day is not proof, but you were close.'
  if (gap > 0)
    return `Today you came out ${gap}% more predictable than you thought. One day, though.`
  return `Today you were ${-gap}% less predictable than you gave yourself credit for.`
}
