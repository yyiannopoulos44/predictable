import { useState } from 'react'
import { Button } from '../components/Button'
import { SampleDataBadge } from '../components/SampleDataBadge'
import { Meter } from '../components/Meter'

type Step = {
  title: React.ReactNode
  body: string
  figure: () => React.ReactElement
}

/** A fake card, so the first thing a new user sees is the thing itself. */
function PredictionPreview() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 text-left">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">
          Sleep
        </span>
        <span className="text-[19px] leading-none font-semibold tabular-nums">
          88%
        </span>
      </div>
      <Meter value={88} className="mt-3" />
      <p className="mt-3 text-[15px] leading-snug font-semibold">
        You will snooze your first alarm.
      </p>
      <p className="mt-1 text-[12px] text-muted">
        You have snoozed on 19 of the last 21 weekdays.
      </p>
    </div>
  )
}

function VerdictPreview() {
  return (
    <div className="space-y-2 text-left">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-win-soft text-[12px] font-bold text-win">
          ✕
        </span>
        <span className="text-[13px] leading-snug">
          Up on the first alarm.{' '}
          <span className="font-semibold text-win">Proved wrong.</span>
        </span>
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lose-soft text-[12px] font-bold text-lose">
          ✓
        </span>
        <span className="text-[13px] leading-snug">
          Coffee before the lecture.{' '}
          <span className="font-semibold text-lose">It called it.</span>
        </span>
      </div>
    </div>
  )
}

function QuestPreview() {
  return (
    <div className="space-y-2 text-left">
      {[
        ['A different counter', 'Because "treat" keeps working for you.'],
        ['Stairs only', 'Small enough that you will actually do it.'],
      ].map(([title, why]) => (
        <div
          key={title}
          className="rounded-2xl border border-border bg-surface p-3"
        >
          <p className="text-[14px] font-semibold">{title}</p>
          <p className="mt-0.5 text-[12px] text-muted">{why}</p>
        </div>
      ))}
    </div>
  )
}

const STEPS: Step[] = [
  {
    title: (
      <>
        Every morning,
        <br />
        we <em className="italic">guess</em> your day.
      </>
    ),
    body: 'Three predictions, each with a confidence and the reason behind it. Nothing is hidden from you.',
    figure: PredictionPreview,
  },
  {
    title: (
      <>
        Your job is to
        <br />
        prove us <em className="italic">wrong</em>.
      </>
    ),
    body: 'Check in at the end of the day. Breaking a prediction the model was sure about counts for more.',
    figure: VerdictPreview,
  },
  {
    title: (
      <>
        Side quests,
        <br />
        if you need a <em className="italic">push</em>.
      </>
    ),
    body: 'Small nudges out of your routine. Tell us what you think of them and the list rearranges itself.',
    figure: QuestPreview,
  },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const current = STEPS[step]
  const isLast = step === STEPS.length - 1
  const Figure = current.figure

  return (
    <div className="flex min-h-full flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-base font-bold text-accent-fg">
          P
        </span>
        <SampleDataBadge />
      </div>

      <div className="flex flex-1 flex-col justify-center py-8">
        <h1 className="font-display text-[34px] leading-[1.15] font-semibold">
          {current.title}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          {current.body}
        </p>
        <div className="mt-7">
          <Figure />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-center gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === step ? 'w-6 bg-accent' : 'w-1.5 bg-border'
              }`}
            />
          ))}
        </div>

        <Button
          onClick={() => (isLast ? onDone() : setStep((s) => s + 1))}
          className="w-full"
        >
          {isLast ? 'Get my first three' : 'Next'}
        </Button>

        {isLast ? (
          <p className="text-center text-xs text-muted">
            A university project. Every name and number is made up.
          </p>
        ) : (
          <button
            type="button"
            onClick={onDone}
            className="w-full text-center text-xs font-medium text-muted"
          >
            Skip
          </button>
        )}
      </div>
    </div>
  )
}
