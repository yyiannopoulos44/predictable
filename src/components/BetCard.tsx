import { useId, useState } from 'react'
import { Avatar } from './Avatar'
import { SignalList } from './SignalList'
import type {
  Bet,
  BetRefusal,
  BetResult,
  BetSide,
  PlacedBet,
} from '../services'

type Props = {
  bet: Bet
  /** The user's own bet on it, if they took it. */
  mine: PlacedBet | undefined
  /** Why they cannot bet, or null when they can. */
  refusal: BetRefusal | null
  onPlace: (side: BetSide) => void
  /** What their bet came to, once the day has answered. */
  result: BetResult | undefined
  /** Sample data: move this card's clock to whatever happens next. */
  onSkip: () => void
  /** How far it has been moved already, in minutes. */
  skipped: number
}

/**
 * Two or three times a week: will one of your crew finish one of their own
 * quests today? It is played for what that quest pays them — take it if you
 * read them right, lose it if you do not — so the way to come out ahead is
 * to read your friend better than the model does.
 *
 * Which is only possible where the model is unsure, and that is the whole
 * reason the card appears as rarely as it does. At 90% the app would be
 * handing out points for agreeing with it.
 *
 * Three things the card has to say out loud, and does.
 *
 * Nothing buzzed anybody's phone. A push notification needs a server, there
 * is none, so this is the notification as a mockup can honestly deliver one:
 * in the app, with the time it would have been sent printed on it.
 *
 * The friend is invented, and what they do is drawn from the percentage on
 * the card. That is not a shortcut around the missing server; it is the only
 * arrangement in which the number is a true statement about the thing it
 * describes.
 *
 * And the clock can be moved, because a bet that resolves at nine in the
 * evening cannot be shown to anybody at eleven in the morning. The control
 * says it is sample data and the card says how far it has been pushed. A
 * moved clock the app did not mention is the one thing here that would be a
 * lie.
 */
export function BetCard({
  bet,
  mine,
  refusal,
  onPlace,
  result,
  onSkip,
  skipped,
}: Props) {
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState<BetSide | null>(null)
  const panelId = useId()

  const chance = Math.round(bet.forecast.chance * 100)
  const they = bet.member.name
  const settled = bet.state === 'settled'

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
          {bet.state === 'upcoming'
            ? `Bet · lands ${bet.sent}`
            : settled
              ? `Notification · ${bet.resolves}`
              : bet.state === 'open'
                ? `Notification · ${bet.sent}`
                : `Closed · ${bet.closes}`}
        </p>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          {settled
            ? result
              ? result.won
                ? 'You won'
                : 'You lost'
              : 'Settled'
            : bet.state === 'open'
              ? `Closes ${bet.closes}`
              : bet.state === 'locked'
                ? `In at ${bet.resolves}`
                : 'Today'}
        </p>
      </div>

      {bet.state === 'upcoming' ? (
        <>
          {/* Hidden until it lands, like the wild card: knowing who it is
              about would turn a read into a plan. */}
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            A bet lands at {bet.sent}.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            One of your crew, one of their quests, worth what it pays them.
            You will not know which until it arrives.
          </p>
        </>
      ) : (
        <>
          <div className="mt-2 flex items-start gap-3">
            <Avatar initials={bet.member.initials} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-snug font-semibold">
                {settled
                  ? bet.didIt
                    ? `${they} did it.`
                    : `${they} did not.`
                  : `Will ${they} do this today?`}
              </p>
              <p className="mt-0.5 text-[13px] leading-snug font-semibold text-accent-ink">
                {bet.quest.title}
                <span className="font-normal text-muted">
                  {' '}
                  &middot; {bet.worth} on their day
                </span>
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {bet.quest.blurb}
              </p>
            </div>
          </div>

          {/* The reading, and why the question is worth asking at all: the
              app only brings one of these when it does not know either. */}
          <p className="mt-3 border-t border-border pt-3 text-[13px] text-muted">
            The model reads {they} at{' '}
            <span className="font-semibold tabular-nums text-text">
              {chance}%
            </span>{' '}
            — near enough a coin toss that it has nothing to tell you.
          </p>

          {/* The reading is foldable, never withheld — the same stance the
              prediction cards take. It is the thing being priced. */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-2 flex w-full items-center justify-between text-[12px] font-semibold text-accent-ink"
          >
            {open ? 'Hide the reading' : `Why ${chance}%?`}
            <span
              className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              aria-hidden
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                <path
                  d="m6 9 6 6 6-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
          {open && (
            <>
              <p className="mt-2 text-[12px] leading-relaxed">
                {bet.forecast.reason}
              </p>
              <SignalList signals={bet.forecast.signals} id={panelId} />
            </>
          )}

          {settled ? (
            <Outcome mine={mine} result={result} they={they} chance={chance} />
          ) : mine ? (
            <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2.5 text-[12px] leading-relaxed">
              <span className="font-semibold">
                You say {they}{' '}
                {mine.side === 'will' ? 'will' : 'will not'}
              </span>
              , for {mine.worth} either way. You find out at {bet.resolves}.
            </p>
          ) : refusal === null ? (
            picking === null ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <SideButton
                    label={`${they} will`}
                    price={`+${bet.worth} if they do`}
                    onClick={() => setPicking('will')}
                  />
                  <SideButton
                    label={`${they} won't`}
                    price={`+${bet.worth} if they don’t`}
                    onClick={() => setPicking('wont')}
                  />
                </div>
                {/* What it is worth and which way, at the moment of deciding
                    rather than on another screen. */}
                <p className="mt-2 text-[12px] text-muted">
                  {bet.worth} to your week if you have them right,{' '}
                  {bet.worth} off it if you do not. It costs {they} nothing
                  either way: this is your read, not their day.
                </p>
              </>
            ) : (
              // A bet cannot be taken back, so it takes a second tap. The
              // same rule spending a wild card follows.
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onPlace(picking)
                    setPicking(null)
                  }}
                  className="w-full rounded-xl bg-accent px-4 py-3 text-[13px] font-semibold text-accent-fg transition-all active:scale-[0.98]"
                >
                  Say {they} {picking === 'will' ? 'will' : 'will not'}
                  {' · '}
                  {bet.worth} either way
                </button>
                <button
                  type="button"
                  onClick={() => setPicking(null)}
                  className="w-full text-[12px] font-semibold text-muted"
                >
                  Not that one
                </button>
              </div>
            )
          ) : (
            <Refused refusal={refusal} closes={bet.closes} />
          )}
        </>
      )}

      {/* Naming the friend here would give away the one thing the upcoming
          card is keeping back, so before it lands the sentence is about the
          crew rather than about any one of them. */}
      <p className="mt-3 border-t border-border pt-2.5 text-[12px] leading-relaxed text-muted">
        {bet.state === 'upcoming' ? (
          <>
            Your crew are made up, and what they do is drawn from the
            model&rsquo;s reading of them &mdash; the only arrangement in which
            a number like that is true of the thing it describes.
          </>
        ) : (
          <>
            {they} is made up, and what they do today is drawn from that{' '}
            {chance}% &mdash; the only arrangement in which a number like it is
            true of the thing it describes.
          </>
        )}{' '}
        Nothing buzzed your phone either: there is no server here to send it
        from.
      </p>

      {!settled && (
        <div className="mt-2 flex items-baseline justify-between gap-3">
          <button
            type="button"
            onClick={onSkip}
            className="text-[11px] font-semibold tracking-[0.06em] text-accent-ink uppercase"
          >
            Sample data ·{' '}
            {bet.state === 'upcoming'
              ? `skip to ${bet.sent}`
              : 'skip to the result'}
          </button>
          {skipped > 0 && (
            <p className="text-[11px] text-muted tabular-nums">
              clock moved {Math.floor(skipped / 60)}h {skipped % 60}m
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/* The price is on the button that takes it, as it has been since phase 11.
   It is the same number on both now, so what each one prints is the half of
   it that is its own: two identical sub-lines would read as a rendering
   mistake rather than as symmetry. */
function SideButton({
  label,
  price,
  onClick,
}: {
  label: string
  price: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-left transition-all active:scale-[0.98] hover:bg-accent-soft"
    >
      <span className="block text-[13px] font-semibold">{label}</span>
      <span className="mt-0.5 block text-[12px] text-muted">{price}</span>
    </button>
  )
}

/**
 * What the day came to. The glyph carries the result as well as the colour,
 * because nothing in this app is signalled by colour alone.
 */
function Outcome({
  mine,
  result,
  they,
  chance,
}: {
  mine: PlacedBet | undefined
  result: BetResult | undefined
  they: string
  chance: number
}) {
  if (!mine || !result)
    return (
      <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[12px] leading-relaxed text-muted">
        You were not in on this one. The model read {they} at {chance}%, and
        there are two or three of these a week.
      </p>
    )

  return (
    <p
      className={`mt-3 rounded-xl px-3 py-2.5 text-[12px] leading-relaxed ${
        result.won ? 'bg-win-soft text-win' : 'bg-lose-soft text-lose'
      }`}
    >
      <span className="font-semibold" aria-hidden>
        {result.won ? '✓ ' : '✕ '}
      </span>
      <span className="font-semibold">
        {result.won ? 'You read them right' : 'You read them wrong'}:{' '}
      </span>
      you said {mine.side === 'will' ? 'they would' : 'they would not'}.{' '}
      {result.won
        ? `That is +${result.net} on your week, and it cost ${they} nothing.`
        : `That is ${Math.abs(result.net)} off your week.`}
    </p>
  )
}

/** Why there is no bet to take, in words rather than a greyed-out button. */
function Refused({
  refusal,
  closes,
}: {
  refusal: BetRefusal
  closes: string
}) {
  const line =
    refusal === 'closed'
      ? `Betting closed at ${closes}. A bet on a day that has already happened is not a bet.`
      : refusal === 'upcoming'
        ? 'Not yet.'
        : 'Nothing to bet on.'

  return (
    <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[12px] leading-relaxed text-muted">
      {line}
    </p>
  )
}
