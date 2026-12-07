import { useState } from 'react'
import { Button } from '../components/Button'
import { StoryCard } from '../components/StoryCard'
import { shareStory, type ShareResult } from '../services'
import { useAppState } from '../store/useAppState'

type View = 'day' | 'week'

const TABS: { id: View; label: string }[] = [
  { id: 'day', label: 'Today' },
  { id: 'week', label: 'This week' },
]

type Props = {
  onDone: () => void
  /** Which card to open on. Filing lands on the day; You asks for the week. */
  start?: View
}

/**
 * The filed days, as the part of them the user gets to hold up. The reports
 * themselves are longer and stay where they were sent; these are the cards.
 *
 * Both are the same object with different numbers in it, so the switch costs
 * nothing and a week is read on the same scale as a day.
 */
export function Report({ onDone, start = 'day' }: Props) {
  const { reportCard, weekCard, reportDays, profile } = useAppState()
  const [view, setView] = useState<View>(start)
  const [sharing, setSharing] = useState(false)
  const [result, setResult] = useState<ShareResult | null>(null)

  const name = profile?.identity.name?.split(' ')[0] ?? 'You'
  const card = view === 'day' ? reportCard : weekCard

  const share = () => {
    if (!card) return
    setSharing(true)
    setResult(null)
    void shareStory(card, name)
      .then(setResult)
      .catch(() => setResult('failed'))
      .finally(() => setSharing(false))
  }

  // Switching cards makes the old status a lie about the new one.
  const show = (next: View) => {
    setView(next)
    setResult(null)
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
          {view === 'day' ? 'Today, filed.' : 'Your week.'}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {view === 'day'
            ? `${
                reportDays === 1
                  ? 'The first day is in.'
                  : `${reportDays} days are in now.`
              } The full report went to your profile and stays there. This is the part you can show people.`
            : 'The last seven days, built only from the ones you filed. An empty day is a gap, not a zero.'}
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Which card"
        className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={view === tab.id}
            onClick={() => show(tab.id)}
            className={`rounded-lg px-3 py-2 text-[13px] font-semibold transition-all ${
              view === tab.id
                ? 'bg-surface text-text shadow-sm'
                : 'text-muted hover:text-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {card ? (
        <StoryCard card={card} name={name} />
      ) : (
        <p className="rounded-xl border border-border bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-muted">
          {view === 'day'
            ? 'Nothing is filed for today yet. Check in, then file the day.'
            : 'Nothing is filed in the last seven days. File one day and the week starts to have a shape.'}
        </p>
      )}

      <div className="mt-auto space-y-2 pt-2">
        <Button
          onClick={share}
          disabled={sharing || !card}
          className="w-full"
        >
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
