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
        `${name} — finished. Not one of today’s, so no points.`
      : // "Rests for a week" is printed under Done today, where the quest
        // now is. Saying it here as well was the same fact twice in two
        // places the user reads one after the other.
        `${name} — finished. +${reaction.worth} points.`

  if (reaction.stillOn) {
    // It is still one of today's, so nothing on this screen moved. Saying
    // "noted" and leaving it there would read as the tap having done
    // nothing at all.
    if (reaction.feedback === 'more')
      return `${name} — more like this. It changes tomorrow’s list, not today’s.`
    // "Not today. It stays on today" is what the shortened generic line
    // came out as, which is a sentence arguing with itself.
    if (reaction.feedback === 'skipped')
      return `${name} — skipped. Still on today’s list if you change your mind.`
    return `${name} — ${said}. It stays on today; the model takes it into tomorrow.`
  }

  if (reaction.feedback === 'liked')
    return `${name} — saved. It comes back unannounced, within a week or so.`

  // Something had to take its place, or the day would stop adding up to ten.
  const taken = reaction.replacedBy
    ? ` “${reaction.replacedBy}” takes its place, worth the same.`
    : ''
  return `${name} — ${said}, so it is off today.${taken}`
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
    dayOffRefusal,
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
            ? 'You spent a wild card. Nothing to do, and the day still counts.'
            : 'Today’s quests, picked for you. A photo is what finishes one.'}
        </p>
      </header>

      {/* What the day is worth, in the one place the quests are. A total
          the user has to add up themselves is a total they will not trust.
          The rule behind it — ten a day whatever the day holds — is stated
          on the week's card on You, and the badges on the cards below add
          up to it in front of the reader, so it is not restated here. */}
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
            {pointsWeek.got} of {pointsWeek.of} this week.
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
            You earned it with a wild card. Your run holds even if you skip
            tonight.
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
            {dayOffRefusal === 'filed'
              ? 'Today is already saved, so there is nothing to take off. Keep it for tomorrow.'
              : 'A day off: no quests, and your run holds. Spent on today, and it cannot be undone.'}
          </p>
          {/* A refusal says which refusal it is, rather than greying the
              button out and leaving the user to guess. */}
          {!dayOffRefusal && (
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
          )}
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
            You turned down or finished everything. The finished ones come
            back in a week.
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
            Finished with a photo. Each rests a week, and sharing is yours to
            decide.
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
                    — kept only while this page is open. Removing it unfinishes
                    the quest.{' '}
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
