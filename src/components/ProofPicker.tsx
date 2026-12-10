import { useRef } from 'react'
import { profileService } from '../services'
import type { Proof, ProofKind } from '../services'

type Props = {
  proof: Proof | undefined
  onChange: (proof: Proof | null) => void
  /** Used to tie the controls to the prediction they back up. */
  label: string
}

const OPTIONS: { kind: ProofKind; text: string }[] = [
  { kind: 'photo', text: 'Photo' },
  { kind: 'note', text: 'A note' },
  { kind: 'friend', text: 'A friend saw' },
]

/**
 * Optional backing for a broken prediction. Nothing here is required, and
 * nothing is verified — it is a mockup, and the point is the gesture of
 * putting something behind a claim.
 */
export function ProofPicker({ proof, onChange, label }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const crew = profileService.crew()

  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2 p-3">
      <p className="text-[12px] font-semibold">
        Back it up?{' '}
        <span className="font-normal text-muted">
          Optional. It stands behind the claim and cannot move your score.
        </span>
      </p>

      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={label}>
        {OPTIONS.map((option) => {
          const on = proof?.kind === option.kind
          return (
            <button
              key={option.kind}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) return onChange(null)
                if (option.kind === 'photo') return fileInput.current?.click()
                onChange({ kind: option.kind })
              }}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all active:scale-[0.97] ${
                on
                  ? 'border-win bg-win-soft text-win'
                  : 'border-border bg-surface text-muted hover:text-text'
              }`}
            >
              {option.text}
            </button>
          )
        })}
      </div>

      {/* The file never leaves the page: only its name is kept. */}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onChange({ kind: 'photo', photoName: file.name })
          e.target.value = ''
        }}
      />

      {proof?.kind === 'photo' && (
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          <span className="font-semibold text-text">{proof.photoName}</span> —
          kept only while this page is open. The image is never stored.
        </p>
      )}

      {proof?.kind === 'note' && (
        <input
          autoFocus
          value={proof.note ?? ''}
          onChange={(e) => onChange({ kind: 'note', note: e.target.value })}
          placeholder="What actually happened?"
          className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text placeholder:text-muted"
        />
      )}

      {proof?.kind === 'friend' && (
        <div className="mt-2 flex flex-wrap gap-2">
          {crew.map((member) => (
            <button
              key={member.id}
              type="button"
              aria-pressed={proof.friendId === member.id}
              onClick={() =>
                onChange({ kind: 'friend', friendId: member.id })
              }
              className={`rounded-full border px-3 py-1.5 text-[12px] font-medium ${
                proof.friendId === member.id
                  ? 'border-win bg-win-soft text-win'
                  : 'border-border bg-surface text-muted'
              }`}
            >
              {member.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
