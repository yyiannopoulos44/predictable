import { ChipGroup } from './ChipGroup'
import { Field } from './Field'
import type { Answers, Question } from '../services'

/**
 * One question, rendered from its data. Shared by the lifestyle flow and the
 * screen where the model's reading of you can be corrected: a correction has
 * to land in the same answer the reading was built from, or it changes
 * nothing downstream.
 */
export function QuestionBlock({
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
