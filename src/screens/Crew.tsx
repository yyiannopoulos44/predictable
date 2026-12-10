import { Avatar } from '../components/Avatar'
import { CategoryChip } from '../components/CategoryChip'
import { CrewChallengeBoard } from '../components/CrewChallengeBoard'
import { Leaderboard } from '../components/Leaderboard'
import { SampleShot } from '../components/SampleShot'
import { StreakBadge } from '../components/StreakBadge'
import { profileService } from '../services'
import type { Quest, QuestProof } from '../services'
import { useAppState } from '../store/useAppState'

/**
 * One post: somebody, a picture, and the quest it is of. Nothing is counted
 * and nobody is ranked — a post is here because its owner decided to put it
 * here, and because there was a photo to put.
 */
type Post = {
  key: string
  initials: string
  name: string
  quest: Quest
  mine: boolean
  /** Their days in a row, when they chose to show the number. */
  streak?: number
  /** Only the user has a real one. The crew's picture is drawn. */
  photo?: QuestProof
}

/** What the badge says out loud. Nobody has to guess at somebody else's number. */
const streakLabel = (name: string, days: number) =>
  days === 0
    ? `${name} has no run going.`
    : `${name}: ${days} ${days === 1 ? 'day' : 'days'} in a row.`

function PostCard({ post }: { post: Post }) {
  const when = post.photo
    ? new Date(post.photo.at).toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Earlier today'

  return (
    <li
      className={`overflow-hidden rounded-2xl border ${
        post.mine ? 'border-accent-ink/30' : 'border-border'
      } bg-surface`}
    >
      <div className="flex items-center gap-3 p-3.5">
        <Avatar initials={post.initials} mine={post.mine} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-[14px] leading-snug font-semibold">
              {post.name}
            </p>
            {post.streak !== undefined && (
              <StreakBadge days={post.streak} label={streakLabel(post.name, post.streak)} />
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-muted">{when}</p>
        </div>
        <CategoryChip category={post.quest.category} />
      </div>

      <div className="aspect-[4/5] w-full bg-surface-2">
        {post.photo ? (
          <img
            src={post.photo.url}
            alt={`Your photo for “${post.quest.title}”`}
            className="h-full w-full object-cover"
          />
        ) : (
          <SampleShot seed={post.key} category={post.quest.category} />
        )}
      </div>

      <p className="p-3.5 text-[15px] leading-snug font-semibold">
        {post.quest.title}
      </p>
    </li>
  )
}

export function Crew() {
  const {
    profile,
    doneToday,
    sharedQuests,
    questProof,
    streak,
    shareStreak,
    crewChallenge,
    crewChallengeDone,
    takeCrewChallenge,
    questReview,
    reviewing,
    board,
  } = useAppState()
  const me = profileService.summary(profile)
  const shares = profileService.crewShares()

  // Shared and backed. The store keeps those two in step, so this is the
  // same set the daily report calls shared.
  const mine: Post[] = doneToday
    .filter((quest) => sharedQuests[quest.id] && questProof[quest.id])
    .map((quest) => ({
      key: `me-${quest.id}`,
      initials: me.initials,
      name: me.name,
      quest,
      mine: true,
      // The user's own number is on the same footing as everybody else's:
      // it shows because they turned it on, not because it is theirs.
      ...(shareStreak ? { streak: streak.days } : {}),
      photo: questProof[quest.id],
    }))

  const theirs: Post[] = shares.flatMap(({ member, quests }) =>
    quests.map((quest) => ({
      key: `${member.id}-${quest.id}`,
      initials: member.initials,
      name: member.name,
      quest,
      mine: false,
      ...(member.sharesStreak ? { streak: member.streak } : {}),
    })),
  )

  const feed = [...mine, ...theirs]
  // Everybody, whether or not they posted: the crew is not the feed, and a
  // quiet day should not make somebody disappear.
  const quiet = shares.filter(({ quests }) => quests.length === 0)

  return (
    <div className="flex min-h-full flex-col gap-4 px-5 pt-5 pb-8">
      <header>
        <h1 className="font-display text-[30px] leading-[1.15] font-semibold">
          Crew
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Where you all stand, this week&rsquo;s challenge, and what people
          chose to show. You climb the board with the week&rsquo;s quests —
          ten a day for everybody, whatever their day holds.
        </p>
      </header>

      {/* Before the feed: the one thing on this screen the whole crew has
          in common this week. The feed is what has already happened. */}
      {crewChallenge && (
        <CrewChallengeBoard
          challenge={crewChallenge}
          me={me}
          proof={questProof[crewChallenge.quest.id]}
          done={crewChallengeDone}
          onProve={takeCrewChallenge}
          review={questReview[crewChallenge.quest.id]}
          reviewing={reviewing[crewChallenge.quest.id] ?? false}
        />
      )}

      {/* What to do this week, then where everybody stands, then what has
          already happened. The feed is the last of the three because it is
          the only one that is about the past. */}
      <Leaderboard rows={board} />

      {mine.length === 0 && (
        <p className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
          You have nothing up today. Finish a side quest, add the photo, and
          decide whether it goes here.
        </p>
      )}

      <ul className="space-y-3">
        {feed.map((post) => (
          <PostCard key={post.key} post={post} />
        ))}
      </ul>

      {quiet.length > 0 && (
        <section>
          <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
            Also in your crew
          </h2>
          <ul className="mt-2 space-y-2">
            {quiet.map(({ member }) => (
              <li
                key={member.id}
                className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5"
              >
                <Avatar initials={member.initials} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-[14px] leading-snug font-semibold">
                      {member.name}
                    </p>
                    {member.sharesStreak && (
                      <StreakBadge
                        days={member.streak}
                        label={streakLabel(member.name, member.streak)}
                      />
                    )}
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                    {member.status}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-auto pt-2 text-center text-[12px] leading-relaxed text-muted">
        These people are invented for the project, and so are their pictures
        and their numbers. Nobody is being compared to anybody real.
      </p>
    </div>
  )
}
