import { useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { ChipGroup } from '../components/ChipGroup'
import { Field } from '../components/Field'
import {
  QUESTION_STEPS,
  isQuestionVisible,
  pruneHiddenAnswers,
  type Answers,
  type Question,
} from '../services'
import { useAppState } from '../store/useAppState'

type Props = {
  onDone: () => void
  onBack: () => void
}

function QuestionBlock({
  question,
  answers,
  onChange,
}: {
  question: Question
  answers: Answers
  onChange: (value: string | string[]) => void
}) {
  const value = answers[question.id]

  if (question.kind === 'text') {
    return (
      <Field
        label={question.label}
        hint={question.hint}
        placeholder={question.placeholder}
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }

  return (
    <div>
      <span className="block text-[14px] leading-snug font-semibold">
        {question.label}
      </span>
      {question.hint && (
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
          {question.hint}
        </p>
      )}
      <ChipGroup
        label={question.label}
        options={question.options ?? []}
        value={value}
        multiple={question.kind === 'multi'}
        exclusive={question.exclusive}
        onChange={onChange}
      />
    </div>
  )
}

export function Lifestyle({ onDone, onBack }: Props) {
  const { profile, saveAnswers } = useAppState()
  const [answers, setAnswers] = useState<Answers>(profile?.answers ?? {})
  const [index, setIndex] = useState(0)
  const [showMissing, setShowMissing] = useState(false)

  const step = QUESTION_STEPS[index]
  const isLast = index === QUESTION_STEPS.length - 1

  const visible = useMemo(
    () => step.questions.filter((q) => isQuestionVisible(q, answers)),
    [step, answers],
  )

  // A question the user cannot see cannot be required.
  const missing = visible.filter(
    (q) => !q.optional && !hasAnswer(answers[q.id]),
  )

  const set = (id: string, value: string | string[]) => {
    setAnswers((prev) => pruneHiddenAnswers({ ...prev, [id]: value }))
    setShowMissing(false)
  }

  const next = () => {
    if (missing.length > 0) return setShowMissing(true)
    if (!isLast) {
      setIndex((i) => i + 1)
      return
    }
    saveAnswers(pruneHiddenAnswers(answers))
    onDone()
  }

  return (
    <div className="flex min-h-full flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => (index === 0 ? onBack() : setIndex((i) => i - 1))}
          className="text-[13px] font-semibold text-muted"
        >
          ‹ Back
        </button>
        <span className="text-[12px] text-muted tabular-nums">
          {index + 1} of {QUESTION_STEPS.length}
        </span>
      </div>

      <div
        className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface-2"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${((index + 1) / QUESTION_STEPS.length) * 100}%` }}
        />
      </div>

      <div className="mt-6">
        <h1 className="font-display text-[27px] leading-[1.15] font-semibold">
          {step.title}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {step.blurb}
        </p>
      </div>

      <div className="mt-6 space-y-6">
        {visible.map((question) => (
          <QuestionBlock
            key={question.id}
            question={question}
            answers={answers}
            onChange={(value) => set(question.id, value)}
          />
        ))}
      </div>

      <div className="mt-auto space-y-2 pt-8">
        {showMissing && missing.length > 0 && (
          <p className="text-center text-[12px] font-medium text-lose">
            {missing.length === 1
              ? 'One left on this screen.'
              : `${missing.length} left on this screen.`}
          </p>
        )}
        <Button onClick={next} className="w-full">
          {isLast ? 'Build my profile' : 'Next'}
        </Button>
      </div>
    </div>
  )
}

function hasAnswer(value: Answers[string] | undefined): boolean {
  if (Array.isArray(value)) return value.length > 0
  return typeof value === 'string' && value.trim() !== ''
}
