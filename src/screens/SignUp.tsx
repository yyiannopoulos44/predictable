import { useState } from 'react'
import { Button } from '../components/Button'
import { ChipGroup } from '../components/ChipGroup'
import { Field } from '../components/Field'
import { useAppState } from '../store/useAppState'
import type { Gender, Identity, QuestionOption } from '../services'

const GENDERS: QuestionOption[] = [
  { value: 'female', label: 'Woman' },
  { value: 'male', label: 'Man' },
  { value: 'nonbinary', label: 'Non-binary' },
  { value: 'unsaid', label: 'Rather not say' },
]

/** Deliberately loose: this is a mockup, not a mailing list. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Errors = Partial<Record<'name' | 'email' | 'age', string>>

function validate(name: string, email: string, age: string): Errors {
  const errors: Errors = {}
  if (name.trim().length < 2) errors.name = 'We need something to call you.'
  if (!EMAIL.test(email.trim())) errors.email = 'That does not look like an email.'
  const n = Number(age)
  if (!age.trim()) errors.age = 'How old are you?'
  else if (!Number.isFinite(n) || n < 13 || n > 120)
    errors.age = 'Somewhere between 13 and 120.'
  return errors
}

export function SignUp({ onDone }: { onDone: () => void }) {
  const { profile, saveIdentity } = useAppState()

  const [name, setName] = useState(profile?.identity.name ?? '')
  const [email, setEmail] = useState(profile?.identity.email ?? '')
  const [age, setAge] = useState(
    profile?.identity.age != null ? String(profile.identity.age) : '',
  )
  const [gender, setGender] = useState<Gender>(
    profile?.identity.gender ?? 'unsaid',
  )
  // Errors appear on submit, not while someone is still typing their name.
  const [showErrors, setShowErrors] = useState(false)

  const errors = validate(name, email, age)
  const shown: Errors = showErrors ? errors : {}

  const submit = () => {
    if (Object.keys(errors).length > 0) return setShowErrors(true)
    const identity: Identity = {
      name: name.trim(),
      email: email.trim(),
      age: Number(age),
      gender,
    }
    saveIdentity(identity)
    onDone()
  }

  return (
    <div className="flex min-h-full flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-base font-bold text-accent-fg">
        P
      </span>

      <div className="mt-7">
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          First, who are
          <br />
          we guessing about?
        </h1>
        <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
          The model needs a person to be wrong about.
        </p>
      </div>

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field
          label="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Maria Papadopoulou"
          autoComplete="name"
          error={shown.name}
        />
        <Field
          label="Email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maria@example.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          error={shown.email}
        />
        <Field
          label="Age"
          inputMode="numeric"
          value={age}
          onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
          placeholder="21"
          error={shown.age}
        />

        <div>
          <span className="block text-[13px] font-semibold">Gender</span>
          <ChipGroup
            label="Gender"
            options={GENDERS}
            value={gender}
            onChange={(v) => setGender(v as Gender)}
          />
        </div>

        {/* Submits the form, so Enter from any field works too. */}
        <Button type="submit" className="w-full">
          Continue
        </Button>
      </form>

      <div className="mt-5 space-y-3">
        <p className="rounded-xl border border-border bg-surface-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
          <span className="font-semibold text-text">
            This stays in your browser.
          </span>{' '}
          There is no account and no server — nothing you type here leaves this
          device. It is a university project, and you can wipe it from the You
          screen at any time.
        </p>

        <button
          type="button"
          onClick={() => {
            setName('Nikos Pappas')
            setEmail('nikos@example.com')
            setAge('21')
            setGender('unsaid')
            setShowErrors(false)
          }}
          className="w-full text-center text-[12px] font-medium text-muted underline underline-offset-2"
        >
          Fill it with a sample person
        </button>
      </div>
    </div>
  )
}
