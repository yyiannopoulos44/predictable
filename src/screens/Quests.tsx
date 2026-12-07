import { useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { QuestCard } from '../components/QuestCard'
import { ProofButton } from '../components/ProofButton'
import { ShareToggle } from '../components/ShareToggle'
import { useAppState } from '../store/useAppState'

/** How many are on screen before the user asks for more. */
const VISIBLE = 8

const REACTION_WORD = {
  more: 'more like this',
  less: 'fewer like this',
  done: 'done',
  skipped: 'not today',
  liked: 'save it',
} as const

/** What the last reaction did, in one sentence the user can check. */
function reactionNote(
  reaction: NonNullable<ReturnType<typeof useAppState>['lastReaction']>,
) {
  const name = `“${reaction.title}”`
  const said = REACTION_WORD[reaction.feedback]

  // A reaction can take a quest out of the list entirely, and then there is
  // no new position to report — saying "#-1" would be nonsense.
  if (reaction.to === -1) {
    if (reaction.feedback === 'done')
      return `${name} — done. It is resting for a week so tomorrow is not a repeat.`
    // Hiding something the user just said they wanted needs explaining, or it
    // reads as the app having thrown it away.
    if (reaction.feedback === 'liked')
      return `${name} — saved. It comes back on a day you are not expecting, somewhere in the next week or so.`
    return `${name} — you said ${said}, so it is off the list.`
  }

  return `${name} — you said ${said}, so it moved from #${reaction.from + 1} to #${reaction.to + 1}. The rest shifted with it.`
}

export function Quests() {
  const {
    quests,
    pairQuest,
    questFeedback,
    reactToQuest,
    lastReaction,
    doneToday,
    sharedQuests,
    toggleQuestShare,
    questNudges,
    questProof,
    proveQuest,
    unproveQuest,
    dayOff,
    wildCardsHeld,
    spendWildCard,
  } = useAppState()
  const [showAll, setShowAll] = useState(false)
  // Spending a wild card cannot be undone, so it takes a second tap — the
  // same thing the delete button does for the same reason.
  const [confirmingSpend, setConfirmingSpend] = useState(false)

  const moved =
    lastReaction && lastReaction.from !== lastReaction.to ? lastReaction : null
  const shown = showAll ? quests : quests.slice(0, VISIBLE)
  const hidden = quests.length - shown.length

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          Side quests
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {dayOff
            ? 'You spent a wild card on today. Nothing is being suggested, and the day still counts.'
            : 'Small ways out of your routine, ranked for you. React to any of them and the order changes.'}
        </p>
      </header>

      {dayOff && (
        <Card className="border-accent-ink/30 bg-accent-soft">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
            Day off
          </p>
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            Nothing to do today.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            You earned this one by finishing a wild card. Your run holds
            whether or not you check in tonight, and the model will not read
            the quiet as you losing interest.
          </p>
        </Card>
      )}

      {/* The offer only exists where the thing it removes is. */}
      {!dayOff && wildCardsHeld > 0 && (
        <Card className="border-accent-ink/30 bg-accent-soft">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
            {wildCardsHeld === 1 ? 'One wild card in hand' : `${wildCardsHeld} wild cards in hand`}
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Spend one and today is a day off: no quests, and your run holds
            anyway. It cannot be taken back, and it is spent on today.
          </p>
          <div className="mt-2.5">
            {confirmingSpend ? (
              <div className="flex gap-2">
                <Button onClick={spendWildCard}>Yes, take today off</Button>
                <Button variant="ghost" onClick={() => setConfirmingSpend(false)}>
                  Not today
                </Button>
              </div>
            ) : (
              <Button variant="secondary" onClick={() => setConfirmingSpend(true)}>
                Take the day off
              </Button>
            )}
          </div>
        </Card>
      )}

      {!dayOff && (
        <>
      {/* The whole point of the recommender is that the user can see it move. */}
      <div
        aria-live="polite"
        className={
          moved
            ? 'rounded-xl border border-accent-ink/30 bg-accent-soft px-3.5 py-2.5 text-[12px] leading-relaxed'
            : 'sr-only'
        }
      >
        {moved && reactionNote(moved)}
      </div>

      {/* What the evening's questions did to this list. The order moved for
          a reason the user gave, so the reason is on the page. */}
      {questNudges.length > 0 && (
        <section className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
          <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            From your check-in
          </h2>
          <ul className="mt-1.5 space-y-1">
            {questNudges.map((nudge) => (
              <li key={nudge} className="text-[12px] leading-relaxed">
                {nudge}
              </li>
            ))}
          </ul>
        </section>
      )}

      {pairQuest && (
        <Card className="border-accent-ink/30 bg-accent-soft">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-accent-ink uppercase">
            Do it with {pairQuest.friend.name}
          </p>
          <p className="mt-1.5 text-[16px] leading-snug font-semibold">
            {pairQuest.quest.title}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {pairQuest.quest.blurb}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            {pairQuest.friend.name} has already done this one. Ask, or do not —
            it stays on your list either way.
          </p>
        </Card>
      )}

      {quests.length === 0 ? (
        <Card>
          <p className="text-[14px] leading-relaxed font-semibold">
            Nothing left to suggest.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            You have turned down or finished everything on offer. The finished
            ones come back after a week.
          </p>
        </Card>
      ) : (
        <ol className="space-y-3">
          {shown.map((ranked, index) => (
            <li key={ranked.quest.id}>
              <QuestCard
                rank={index + 1}
                ranked={ranked}
                reaction={questFeedback[ranked.quest.id]}
                onReact={(feedback) => reactToQuest(ranked.quest.id, feedback)}
                onProve={(file) => proveQuest(ranked.quest.id, file)}
              />
            </li>
          ))}
        </ol>
      )}

        </>
      )}

      {doneToday.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
            Done today
          </h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            These are resting for a week so tomorrow is not a repeat. Sharing
            is yours to decide, one at a time — and it takes a photo, so what
            your crew sees has something behind it.
          </p>
          <ul className="mt-2 space-y-2">
            {doneToday.map((quest) => (
              <li
                key={quest.id}
                className="rounded-2xl border border-border bg-surface p-3.5"
              >
                <div className="flex items-start gap-3">
                  <p className="min-w-0 flex-1 text-[14px] leading-snug font-semibold">
                    {quest.title}
                  </p>
                  <ProofButton
                    proof={questProof[quest.id]}
                    title={quest.title}
                    onPick={(file) => proveQuest(quest.id, file)}
                  />
                </div>
                {questProof[quest.id] && (
                  <p className="mt-2 text-[12px] leading-relaxed text-muted">
                    <span className="font-semibold text-text">
                      {questProof[quest.id]!.name}
                    </span>{' '}
                    — kept only while this page is open, and only so your crew
                    can see it.{' '}
                    <button
                      type="button"
                      onClick={() => unproveQuest(quest.id)}
                      className="font-semibold text-lose underline underline-offset-2"
                    >
                      Remove
                    </button>
                  </p>
                )}

                <div className="mt-2.5 border-t border-border pt-2.5">
                  <ShareToggle
                    shared={sharedQuests[quest.id] ?? false}
                    disabled={!questProof[quest.id]}
                    onToggle={() => toggleQuestShare(quest.id)}
                    label="Share with crew"
                    hint={
                      !questProof[quest.id]
                        ? 'Add a photo first. Nothing goes to your crew on your word alone.'
                        : sharedQuests[quest.id]
                          ? 'Your crew can see this one, and the photo with it.'
                          : 'Nobody sees this unless you turn it on.'
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hidden > 0 && !dayOff && (
        <Button variant="secondary" onClick={() => setShowAll(true)}>
          Show {hidden} more
        </Button>
      )}
      {showAll && !dayOff && quests.length > VISIBLE && (
        <Button variant="ghost" onClick={() => setShowAll(false)}>
          Show fewer
        </Button>
      )}
    </div>
  )
}
