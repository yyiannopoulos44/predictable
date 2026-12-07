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
}

/**
 * The camera in the corner of a quest. A photo is how the app tells doing
 * something from saying you did it — which matters because a finished quest
 * can be put in front of other people.
 *
 * Nothing is verified. It is a mockup, and a photo of a staircase is a photo
 * of a staircase; what it changes is that there is something to show.
 */
export function ProofButton({ proof, title, onPick, tone = 'app' }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const resting =
    tone === 'wild'
      ? 'border-wild-muted/40 bg-wild-bg text-wild-muted hover:text-wild-text'
      : 'border-border bg-surface-2 text-muted hover:text-text'

  return (
    <>
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        aria-label={
          proof
            ? `Replace the photo for “${title}”`
            : `Add a photo proving you did “${title}”`
        }
        className={
          proof
            ? 'shrink-0 rounded-xl border border-win/50 p-0.5 transition-all active:scale-[0.97]'
            : `flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-all active:scale-[0.97] ${resting}`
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
            Add proof
          </>
        )}
      </button>

      {/* The file never leaves the page. On a phone this offers the camera
          as well as the library, which is the gesture the button promises. */}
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
    </>
  )
}
