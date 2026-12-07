import { useState } from 'react'
import { Button } from '../components/Button'
import { StoryCard } from '../components/StoryCard'
import { shareStory, type ShareResult } from '../services'
import { useAppState } from '../store/useAppState'

/**
 * The filed day, as the one part of it the user gets to hold up. The report
 * itself is longer and stays where it was sent; this is the card.
 */
export function Report({ onDone }: { onDone: () => void }) {
  const { reportCard, reportDays, profile } = useAppState()
  const [sharing, setSharing] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  const name = profile?.identity.name?.split(' ')[0] ?? 'You'

  if (!reportCard) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] text-muted">
          Nothing is filed for today yet.
        </p>
        <Button onClick={onDone}>Back</Button>
      </div>
    )
  }

  const share = () => {
    setSharing(true)
    setResult(null)
    void shareStory(reportCard, name)
      .then(setResult)
      .catch(() => setResult('failed'))
      .finally(() => setSharing(false))
  }

  return (
    <div className="flex min-h-full flex-col gap-5 px-5 pt-5 pb-8">
      <header>
        <button
          type="button"
          onClick={onDone}
          className="text-[13px] font-semibold text-muted"
        >
          ‹ Done
        </button>
        <h1 className="font-display mt-2 text-[28px] leading-[1.15] font-semibold">
          Today, filed.
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {reportDays === 1
            ? 'The first day is in.'
            : `${reportDays} days are in now.`}{' '}
          The full report went to your profile and stays there. This is the
          part you can show people.
        </p>
      </header>

      <StoryCard card={reportCard} name={name} />

      <div className="mt-auto space-y-2 pt-2">
        <Button onClick={share} disabled={sharing} className="w-full">
          {sharing ? 'Making the image…' : 'Share it'}
        </Button>
        <p
          aria-live="polite"
          className="min-h-[1.25rem] text-center text-[12px] leading-relaxed text-muted"
        >
          {result === 'shared' && 'Sent to whatever you picked.'}
          {result === 'downloaded' &&
            'Saved as a PNG — a story is 9:16, so it will fit straight into Instagram or Facebook.'}
          {result === 'failed' && 'The image would not render. Try again.'}
          {result === null &&
            !sharing &&
            'Opens your phone’s share sheet. On a computer it saves the image instead.'}
        </p>
        <Button variant="ghost" onClick={onDone} className="w-full">
          Done
        </Button>
      </div>
    </div>
  )
}
