import { useRef } from 'react'
import { CameraIcon } from './icons'
import type { QuestProof } from '../services'

type Props = {
  proof: QuestProof | undefined
  /** The quest's title, so the control says what it is for. */
  title: string
  onPick: (file: File) => void
  /**
   * Which palette to wear. The wild card runs against the app's theme, and
   * a button in the app's colours would sit on it like a patch.
   */
  tone?: 'app' | 'wild'
  /**
   * `corner` is the small camera beside a title. `primary` is the full-width
   * button a quest card now leads with, because the photo is no longer an
   * extra — it is the only way to finish anything.
   */
  variant?: 'corner' | 'primary'
  /** The photo is with the reviewer. The real one is a network call. */
  busy?: boolean
}

/**
 * The camera. A photo is how the app tells doing something from saying you
 * did it, and since the photo became mandatory it is the only control on a
 * quest card that finishes anything.
 *
 * What comes back is a verdict, not an acceptance: the picture goes to the
 * reviewer and the quest is finished only if it passes. That is why this
 * button has a waiting state — the reviewer it is written for is a model at
 * the other end of a network call.
 */
export function ProofButton({
  proof,
  title,
  onPick,
  tone = 'app',
  variant = 'corner',
  busy = false,
}: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const resting =
    tone === 'wild'
      ? 'border-wild-muted/40 bg-wild-bg text-wild-muted hover:text-wild-text'
      : 'border-border bg-surface-2 text-muted hover:text-text'

  /* The file never leaves the page. On a phone this offers the camera as
     well as the library, which is the gesture the button promises. */
  const input = (
    <input
      ref={fileInput}
      type="file"
      accept="image/*"
      className="sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0]
        if (file) onPick(file)
        e.target.value = ''
      }}
    />
  )

  const label = proof
    ? `Replace the photo for “${title}”`
    : `Add a photo proving you did “${title}”`

  const open = () => fileInput.current?.click()

  if (variant === 'primary')
    return (
      <>
        <button
          type="button"
          onClick={open}
          disabled={busy}
          aria-label={label}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-[13px] font-semibold text-accent-fg transition-all active:scale-[0.98] hover:opacity-90 disabled:opacity-60"
        >
          <span className="h-4 w-4" aria-hidden>
            <CameraIcon />
          </span>
          {busy ? 'Checking the photo…' : proof ? 'Another photo' : 'Finish it with a photo'}
        </button>
        {input}
      </>
    )

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        aria-label={label}
        className={
          proof
            ? 'shrink-0 rounded-xl border border-win/50 p-0.5 transition-all active:scale-[0.97] disabled:opacity-60'
            : `flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-all active:scale-[0.97] disabled:opacity-60 ${resting}`
        }
      >
        {proof ? (
          <img
            src={proof.url}
            alt=""
            className="h-9 w-9 rounded-[10px] object-cover"
          />
        ) : (
          <>
            <span className="h-3.5 w-3.5" aria-hidden>
              <CameraIcon />
            </span>
            {busy ? 'Checking…' : 'Add proof'}
          </>
        )}
      </button>

      {input}
    </>
  )
}
