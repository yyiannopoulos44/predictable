import { useState } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CrewChallengePanel } from '../components/CrewChallengePanel'
import { PhotoReview } from '../components/PhotoReview'
import { QuestCard } from '../components/QuestCard'
import { ProofButton } from '../components/ProofButton'
import { ShareToggle } from '../components/ShareToggle'
import { useAppState } from '../store/useAppState'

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

  // Finishing one keeps it where it is: it is part of what the day came
  // to, and the day's list is the day rather than a list of things left.
  if (reaction.feedback === 'done')
    return reaction.worth === null
      ? // Finished from somewhere else: the wild card and the week's
        // challenge are quests too, and neither is one of the day's ten.
        `${name} — finished. It is not one of today’s, so it pays nothing, and it rests for a week.`
      : `${name} — finished, and it paid ${reaction.worth}. It stays on today, and rests for a week after that.`

  if (reaction.stillOn) {
    // It is still one of today's, so nothing on this screen moved. Saying
    // "noted" and leaving it there would read as the tap having done
    // nothing at all.
    if (reaction.feedback === 'more')
      return `${name} — you said ${said}. It stays on today; what it moves is which quests fill tomorrow.`
    return `${name} — you said ${said}. It stays on today, and the model takes it into tomorrow.`
  }

  if (reaction.feedback === 'liked')
    return `${name} — saved. It comes back on a day you are not expecting, somewhere in the next week or so.`

  // Something had to take its place, or the day would stop adding up to ten.
  const taken = reaction.replacedBy
    ? ` “${reaction.replacedBy}” takes its place, and is worth the same.`
    : ''
  return `${name} — you said ${said}, so it is off today.${taken}`
}

export function Quests() {
  const {
    dayQuests,
    dayPoints,
    dayWorth,
    pointsWeek,
    crewChallenge,
    crewChallengeDone,
    takeCrewChallenge,
    questFeedback,
    reactToQuest,
    lastReaction,
    doneToday,
    sharedQuests,
    toggleQuestShare,
    questNudges,
    questProof,
    questReview,
    reviewing,
    proveQuest,
    unproveQuest,
    dayOff,
    wildCardsHeld,
    spendWildCard,
  } = useAppState()
  // Spending a wild card cannot be undone, so it takes a second tap — the
  // same thing the delete button does for the same reason.
  const [confirmingSpend, setConfirmingSpend] = useState(false)

  const moved = lastReaction

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          Side quests
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {dayOff
            ? 'You spent a wild card on today. Nothing is being suggested, and the day still counts.'
            : 'Today’s quests, picked for you. Turn one down and another takes its place. A photo is what finishes one, and the app looks at it first.'}
        </p>
      </header>

      {/* What the day is worth, in the one place the quests are. A total
          the user has to add up themselves is a total they will not trust. */}
      {!dayOff && dayQuests.length > 0 && (
        <div className="rounded-xl border border-border bg-surface px-3.5 py-3">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-[17px] font-semibold">
              Today pays {dayWorth}
            </span>
            <span className="text-[13px] tabular-nums">
              <span className="font-semibold">{dayPoints}</span>
              <span className="text-muted"> so far</span>
            </span>
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Every day is worth ten between its quests, however many of them
            there are and however hard they are. {pointsWeek.got} from quests
            this week, out of the {pointsWeek.of} the days so far have asked
            for.
          </p>
        </div>
      )}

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

      {crewChallenge && (
        <CrewChallengePanel
          challenge={crewChallenge}
          proof={questProof[crewChallenge.quest.id]}
          done={crewChallengeDone}
          onProve={takeCrewChallenge}
          review={questReview[crewChallenge.quest.id]}
          reviewing={reviewing[crewChallenge.quest.id] ?? false}
        />
      )}

      {dayQuests.length === 0 ? (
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
          {dayQuests.map((ranked) => (
            <li key={ranked.quest.id}>
              <QuestCard
                ranked={ranked}
                reaction={questFeedback[ranked.quest.id]}
                onReact={(feedback) => reactToQuest(ranked.quest.id, feedback)}
                onProve={(file) => proveQuest(ranked.quest.id, file)}
                review={questReview[ranked.quest.id]}
                reviewing={reviewing[ranked.quest.id] ?? false}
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
            Each of these was finished with a photo the app accepted, and each
            is resting for a week so tomorrow is not a repeat. Sharing is still
            yours to decide, one at a time.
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
                    busy={reviewing[quest.id] ?? false}
                  />
                </div>
                {questReview[quest.id] &&
                  !questReview[quest.id]!.approved && (
                    <div className="mt-2">
                      <PhotoReview verdict={questReview[quest.id]!} />
                    </div>
                  )}
                {questProof[quest.id] && (
                  <p className="mt-2 text-[12px] leading-relaxed text-muted">
                    <span className="font-semibold text-text">
                      {questProof[quest.id]!.name}
                    </span>{' '}
                    — kept only while this page is open, and only so your crew
                    can see it. Taking it back takes the quest with it: there
                    would be nothing holding it up.{' '}
                    <button
                      type="button"
                      onClick={() => unproveQuest(quest.id)}
                      className="font-semibold text-lose underline underline-offset-2"
                    >
                      Remove
                    </button>
                  </p>
                )}

                {/* The switch used to be dead until there was a photo. It
                    cannot be reached in that state any more: a quest is on
                    this list only because a photo was accepted for it, and
                    withdrawing the photo withdraws the quest. The rule that
                    nothing reaches the crew on your word alone has moved up
                    the page rather than gone. */}
                <div className="mt-2.5 border-t border-border pt-2.5">
                  <ShareToggle
                    shared={sharedQuests[quest.id] ?? false}
                    onToggle={() => toggleQuestShare(quest.id)}
                    label="Share with crew"
                    hint={
                      sharedQuests[quest.id]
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

    </div>
  )
}
