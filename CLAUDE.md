# Predictable

A mobile app mockup for a university assignment. An AI predicts three things
you will do today; your job is to prove it wrong.

- **Audience:** 18–26.
- **Deliverable:** an interactive mockup that looks and behaves like a real
  app, is understandable to a first-time user with no explanation, and can grow
  over the semester.
- **Language:** the app's UI is English. Talk to the user in Greek.

## The two mechanics the assignment requires

1. **Predictive model** — daily predictions, each with a confidence percentage
   and a plain-language reason for why the model believes it.
2. **Recommender system** — side quests whose order changes in response to
   user feedback.

A third mocked model joined them in phase 10: **the photo reviewer**, which
decides whether a quest counts. It sits behind `PhotoReviewer` on the same
terms, and is `async` because the real one is a vision model at the other end
of a network call.

A fourth joined in phase 11: **the friend forecaster**, which reads how likely
one of the crew is to finish a given quest. It is the only reading in the app
the user is asked to put something behind. Phase 12 gave it a second job:
every crew member's week on the leaderboard is drawn from it, by the same
draw the bets resolve with, so the board and a bet about the same quest
cannot come back with different answers.

Every one of them is mocked today, but they live behind the interfaces in
`services/types.ts` so a real model can replace them without touching a single
screen. Two things the UI is built to assume, so any implementation must keep
them: a prediction always carries a `reason` and weighted `signals`, and the
recommender is **stateless** — the app holds `RecommenderState` and passes it
back in, `rank` takes everything else as an explicit `RankContext`, and
`applyFeedback` returns a new state rather than mutating it. The clock is an
argument too (`applyFeedback(…, at)`), which is what makes the cooldown
testable.

The two halves are joined: every quest names the predictions it breaks, and a
quest aimed at one of today's three ranks higher for it.

How the numbers work:

- **Predictability** is weighted by confidence. Hitting a 94% says more about
  you than hitting a 55%, and defying that 94% is the bigger upset. A day
  scores `mean(hit ? confidence : 100 - confidence)`.
- **Predictions are seeded by the date**, so a given day always returns the
  same three. A mockup that reshuffles on reload cannot be demonstrated.
- **Ranking is deterministic**, ties broken by id, so the list never wobbles
  between renders — only feedback moves it. The first three places are then
  reshuffled to span categories, so score order holds from index 3 on, not
  from index 0.
- **Points are separate from predictability.** They come from the quests, ten
  a day whatever the day holds, and a bet can move them. Predictability is
  about the model being right; nothing the user earns or bets touches it, and
  proof never has. *Until phase 12 the points were a break's own confidence,
  with proof paying half as much again. That half of the rule is gone; the
  half that mattered is the one still standing.*

## Stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4. Playfair Display from
Google Fonts for headings; the system sans for everything else. No router — screen state in
`App.tsx` stands in for one, which keeps every transition visible in one place.

## Layout

```
checks/            the check suite: `npm run check`
src/
  App.tsx          screen state, the stand-in router
  navigation.ts    ScreenId / TabId, the bottom-bar tabs
  index.css        theme tokens for light and dark
  components/      shell, nav, shared UI
  screens/         Onboarding, SignUp, Lifestyle, ColdStart, Reading, Today,
                   CheckIn, Results, Report (day + week), Quests, Crew, You
  store/           the day's state: predictions, check-in, recommender
  data/            all sample data, typed
  services/        prediction + recommendation logic behind interfaces
  theme/           light/dark/system provider
```

## Rules

- **Mobile first.** The shell is a phone-width frame, full-bleed on a phone and
  a centered device on desktop so it still reads as mobile in a presentation.
- **Light and dark both work.** Colors come from the tokens in `index.css`
  (`bg-surface`, `text-muted`, `bg-accent`, …), never hardcoded hex. Dark mode
  is class-based on `<html>`; the default follows the system.
- **Serif for headings, sans for everything else.** `font-display` (Playfair
  Display, falling back to Georgia) carries the wordmark, every screen's h1
  and the score in the results ring. Body text, labels and data stay sans:
  Playfair is high contrast and gets fragile below about 20px.
- **Warm and earthy, not cool.** Cream paper and warm near-black, gold as the
  single accent, sage for a win and clay for a loss. Use `accent-ink` rather
  than `accent` whenever the gold is *text* — the button gold is too light to
  read as a label on cream.
- **The canvas blooms at the centre.** `.app-canvas` lays a radial gradient
  over the flat background: light darkens toward the deep brown, dark lifts
  toward the button gold. Because the background moves, check text contrast
  against the *centre* of the gradient, not the edge — `muted` and
  `accent-ink` are tuned to clear AA at the darkest point.
- **Never signal with colour alone.** The active tab carries a pill as well as
  a colour; result rows carry a ✓/✕ glyph as well as sage or clay.
- **Sage is the user's win, clay is the model's.** Proving a prediction wrong
  is the good outcome, so `win` marks the defied rows and `lose` the ones the
  model called correctly. It reads backwards if you think of it as pass/fail.
- **A new screen opens at the top.** `AppShell` resets the scroll on every
  screen change; without it a user arriving at the results landed halfway
  down them.
- **Sample data is never hidden.** The badge in the header stays visible on
  every screen.
- **Screens do not compute.** They read from `src/services`. Services read from
  `src/data`. Nothing in `screens/` imports from `data/` directly — the one
  door in is `src/data/index.ts`.
- **Sample data stays fresh.** History is stored as `daysAgo` offsets, never as
  dates, so it cannot go stale however long the project sits.
- **The pool is bigger than a day needs.** 28 prediction seeds for 3 daily
  slots and 48 quests, so the service has something to choose and tomorrow differs from
  today. Each seed carries weighted `signals` that sum to 1 — those are the
  "why" the user gets to read.
- **Never tell a user something their profile contradicts.** A non-student
  is never given a lecture prediction, and someone who does no sport is never
  told they will skip the gym. `requires` gates both predictions and
  insights, through one shared `fitsProfile`.
- **Keep enough seeds that fit anybody.** Filtering by profile can starve a
  narrow one, and the Today screen would come up short in silence. Seeds with
  no `requires` are the safety net, and the check script proves every profile
  on every weekday still gets three.
- **The recommender has to be seen moving.** Reacting to a quest prints where
  it went ("#1 to #12") and shifts the taste bars on the You screen. A
  reordering nobody notices is indistinguishable from a static list.
- **Never claim a quest suits the user when it does not.** Below `LOW_MATCH`
  the explanation says so outright; the ranking is on screen, so a flattering
  reason there is a lie the user can check.
- **The "why" is never hidden.** Every prediction card can open its evidence:
  the weighted signals and what would count as proving it wrong. A confidence
  number with no reasoning behind it is the thing this app is arguing against.
- **Copy has a budget, and the layout is part of the explanation.** A
  screen's subtitle is under 14 words, a card's headline under 10, a
  supporting line under 16, and a footer is one line at phone width.
  Anything longer goes behind a disclosure the user opened. Before writing a
  paragraph, check whether a heading, a column label or a badge already says
  it — on the board, two of four sentences were facts the layout was already
  stating. See the copy pass below.
- **Small, clean commits**, one per completed step.
- No GitHub repo and no push unless the user asks.

## Progress

- [x] **0. Palette** — warm earthy tokens, centre gradient, AA verified in
      both themes.
- [x] **1. Scaffold** — Vite + React + TS + Tailwind, theme provider with
      light/dark/system, phone-frame shell, bottom navigation, sample-data
      badge, placeholder screens, `git init`.
- [x] **2. `src/data`** — domain types plus a pool of 14 predictions, 12
      quests, crew, a fortnight of history and the model's own insights.
- [x] **3. `src/services`** — `predictionEngine`, `questRecommender` and
      `profileService`, each behind an interface in `services/types.ts`.
- [x] **4. Onboarding + Today** — plus the app store that holds the day's
      predictions, the check-in and the recommender state.
- [x] **5. Check-in + Results** — marking each prediction, the weighted
      score, and the line-by-line breakdown with a "surprise" per row.
- [x] **6. Quests + Crew + You** — the recommender made visible, the crew
      board, and the profile with history, insights and the taste bars.
- [x] **7. Polish** — keyboard focus ring, screen transition, a real
      `README.md`, and a pass at 320px in both themes.

## Phase 2 — a profile instead of a sample user

The app now asks who you are before it guesses anything. Sign-up collects
identity, a second flow collects how the day actually runs, and both feed the
two mechanics.

- [x] **1. Profile model** — `UserProfile`, the questions as data in
      `src/data/profileQuestions.ts`, browser-only persistence, and the
      derivation from answers to taste and tag affinity.
- [x] **2. Sign-up screen** — name, email, age and gender, validated on
      submit, with the profile persisted to the browser.
- [x] **3. Lifestyle questions** — six steps rendered from the question
      data, with `dependsOn` and `skipWhen` deciding what is on screen.
- [x] **4. Personalisation** — predictions filtered by `requires`, the
      recommender seeded from the answers, insights filtered too, and the
      user's own name on the profile screens.
- [x] **5. Edit and reset** — the answers shown back on You, both flows
      reopenable from there, and a confirmed delete that returns to the start.

Rules this phase adds:

- **A hidden question is never required, and its answer is never kept.**
  `pruneHiddenAnswers` runs on every change, so a profile cannot go on
  claiming the user studies law after they answered "no".
- **Every question must change something downstream.** Either it narrows
  which predictions are eligible or it moves the ranking. A question nothing
  reads is a form the user fills in for nothing.
- **No password, and say where the data goes.** There is no server and no
  account; the sign-up screen states that the answers stay in this browser.
- **Show the answers back, and let them be changed.** The You screen lists
  what the user told us with the option labels, not the stored values, and
  both flows reopen from there and return to You rather than dropping the
  user back at Today.
- **Deleting the profile returns to the start.** Without that the user stays
  on You looking at the sample person the services fall back to, which reads
  as the delete having failed.
- **The profile is untrusted input.** It is read back from `localStorage`,
  which an older build may have written in another shape, so it is validated
  on load rather than cast.

## Phase 3 — five users' feedback

Thirteen changes from a round of user testing. Each landed as its own commit.

- [x] **1. Exclusive "None of it"** — a multi-choice question can name one
      option that rules out the rest.
- [x] **2. Spelled-out buttons** — "More like this" / "Fewer like this".
- [x] **3. Quests linked to predictions** — `breaks` on every quest, "Break
      it with" on prediction cards, and aim factored into the ranking.
- [x] **4. Proof at check-in** — photo, note or a witness, optional, worth
      half as much again in points. *The multiplier went in phase 12, when
      points became the quests'. Proof still backs the break up and still
      cannot move the score — but every proof line on Results went on
      printing "· half again" for a whole phase after the multiplier was
      deleted, and the copy pass is what caught it.*
- [x] **5. The score explained** — "How is this calculated?" on Today and
      Results, with a worked example; Today says when to check in.
- [x] **6. Forty-two quests** — seven per category.
- [x] **7. Variety rules** — "fewer" removes, "done" rests for seven days,
      the top three span categories, eight shown at a time. *Phase 12
      replaced the eight with the day: two to five quests adding up to ten.*
- [x] **8. Sharing is a decision** — per-quest switch and a standing choice,
      both off by default.
- [x] **9. Crew without scores** — only what people shared. *Reversed in
      phase 10 by the user's decision: the crew carries a predictability and
      the board ranks on it. What the rule was protecting against is written
      up there rather than deleted.*
- [x] **10. The crew's own choices** — "People with a routine like yours
      loved this", where it is true.
- [x] **11. One shared quest a day** — "Do it with Marina". *Folded into
      the phase 9 group challenge, which is put to the whole crew instead
      of to one person. The rule under it — only say it where it is true —
      is unchanged.*
- [x] **12. Badges for range and nerve** — never for consistency.
- [x] **13. This week against last** — replacing both streaks on You.
- [x] **14. Save it for another day** — a like that hides the quest and
      brings it back on a day the user cannot predict, in place of the
      "remind me tomorrow" the testers asked for.

Rules this phase adds:

- **A rejection is an answer, not a nudge.** "Fewer like this" removes a
  quest from the list; it used to leave it on the page, lower down.
- **A like comes back when it is not expected.** Liking a quest hides it and
  fixes a return day three to ten days out, seeded from the quest and the day
  it was liked. Never tomorrow: a reminder the user can predict is a to-do
  list, which is what this replaces. Two likes on one day get different days,
  so they do not return as a batch.
- **Resting is not invisible.** A finished quest leaves the suggestions but
  stays on screen under "Done today", because that is where the sharing
  decision lives. Hiding it made the privacy switch unreachable.
- **Say it only when it is true.** "People with a routine like yours" is a
  claim: crew carry a `routine`, and only those overlapping the user's two
  strongest categories count. The same for the group challenge — "done it"
  means that person has done that quest, and nothing on the card says anybody
  agreed to anything.
- **Sample data has to be able to fire.** Two features were written, correct
  and permanently dead: the peer line (sleep and screen had one crew member
  each, and it takes two) and "new categories this week" (random history
  covered all six both weeks). A feature nothing in the data can trigger is
  indistinguishable from a broken one, so the checks now hold the data's
  shape, not just the code's.
- **Nothing counts a streak.** Badges are for range and nerve; You compares
  this week with last; the streak is gone from Results too. *Reversed in
  phase 8: the streak came back because the wild card needed something to
  protect. The half about badges still holds — there is no badge for it.*
- **The user's own numbers get explained.** The app argues that a number
  without reasoning deserves distrust, so its own score shows its working.

## Phase 4 — what the model is allowed to assume

Seven changes, each its own commit. The theme is the same throughout: the
model says what it thinks, and the user gets the last word on it.

- [x] **1. Yesterday, not "usually"** — the first questions ask what
      actually happened yesterday, and the answers come straight back as the
      first three predictions, in the user's own words.
- [x] **2. Ten swiped quests** — a deck before the app starts guessing, one
      quest from every category, seeded by the profile.
- [x] **3+4. What is possible, and what is off the table** — budget, free
      hours, who you live with, a car, a pet, the part of town, and a "never"
      list. Five new quests so each one gates something real.
- [x] **5+6. The reading, and your own guess** — three claims the model makes
      about you, each one correctable, then your own estimate of how
      predictable you are, shown against the model's on Today and against the
      day's real score on Results.
- [x] **7. Questions held back for the evening** — five predictions ask a
      follow-up at check-in; `studyPlace` deleted, `workShift` made a filter,
      `studyField` put into a quest.

Rules this phase adds:

- **A filter is not a ranking.** `requires` and `avoid` on a quest remove it;
  they never move it down. Somebody who said they have no money is not shown
  a cheaper coffee quest in twelfth place.
- **`requires` and `avoidWhen` are not opposites of each other.** `requires`
  fails on an answer the user never gave, which is right for "only students
  get this" and wrong for "not if you work evenings" — the second would hide
  the quest from everybody who skipped the question. `avoidWhen` passes on a
  missing answer; `requires` fails on one.
- **A swipe on the way in is a taste sample, not a rejection.** The cold-start
  deck moves taste and tag affinity through the same `LEARNING` table, but
  writes nothing into `state.feedback`. Ten quests must not disappear before
  the user has seen a single suggestion.
- **A "wrong" button has to reach the answer.** Calling one of the model's
  readings wrong reopens the question it was read from, so the correction
  lands where the whole model is built. Hiding the sentence would change
  nothing, and the user would be right not to trust it.
- **Nothing re-sorts under the user's finger.** On the reading screen both the
  card order and which card is open are held by *question*, never by claim: a
  correction can swap one claim for another off the same answer and change how
  sure the model is. Keyed by claim, the card being edited walked down the
  page and the panel shut.
- **Two answers must never produce the same sentence.** If correcting an
  answer leaves the claim word for word, the correction looks ignored. Each
  reading names the answer it was read from.
- **Some questions belong to the evening.** Nobody knows at sign-up why they
  will skip the gym on Thursday. A `followUp` is asked at check-in, after the
  verdict it belongs to, and its answer is about *today* — it lifts quest tags
  for the session and never reaches the profile.
- **A quest can say the user's own words.** `fillTemplate` fills `{area}` and
  `{studyField}` at ranking time, in the service, so screens stay dumb. Every
  token has a fallback, because the sentence still has to read for somebody
  who skipped the question.
- **The user guesses first.** The app asks how predictable they think they are
  before it shows a single number, then puts the two side by side. One day is
  one day, and the Results line says so.

## Phase 5 — the daily report

Two changes. At the end of a scored day, Results offers **Submit your daily
report**. `collectReport` gathers the day — every prediction with its verdict,
confidence, kind of proof and follow-up answer; the day's quests and every
quest they actually did, with what each was worth, their reaction and
whether they shared it — and `reportStore.upload` writes it to
`predictable.reports`, which no screen ever reads back. Day by day that is the
profile the recommender is meant to grow on.

What the user gets back is the other half: `reportCard` builds a 9:16 card —
big number, verdict, one line, two to four tiles, the prediction broken by the
widest margin, and what they did. **Share it** redraws the same card at
1080×1920 on a canvas and hands it to `navigator.share`, so it goes straight
into an Instagram or Facebook story; a browser that cannot share a file gets
the PNG as a download instead.

Rules this phase adds:

- **The report is the app's, the card is the user's.** The upload is the part
  the user has no access to, and the screen says so plainly rather than
  pretending nothing was sent. Hiding the collection would be the dishonest
  version of the same feature.
- **A report keeps less than it sees.** The text of a written note and a
  photo's filename are dropped at collection — only `proof.kind` survives —
  and a check asserts that neither they nor the user's email appear anywhere
  in the stored JSON or on the shareable card. A mockup that leaks in a
  screenshot has taught the wrong lesson.
- **Skipping is a signal.** The eight ranked quests go into the report whether
  or not they were done. A report of only what happened cannot tell an
  uninterested user from an unavailable one.
- **The card is drawn twice, so it must agree twice.** `StoryCard` is the DOM
  preview and `storyImage` the canvas the user actually posts. Both anchor the
  lower blocks to the footer, because a thin day left the bottom half of the
  frame empty when the canvas simply flowed downward.
- **A day is filed once.** `dayStamp` keys the report by local date; a second
  submit replaces nothing and the footer switches to *See today's card*.

`learnedFrom(state, reports, now)` is what makes the collection worth
anything: every filed day inside a three-week window is folded into the state
the next day starts from. A reaction given on Tuesday is gone by Wednesday
unless something carries it, and the report is the only thing that outlives
the session.

- **The reports are read once, where the state is built.** During the day a
  reaction reaches the recommender the moment it is given; folding today's
  report in on top of that would count the same tap twice.
- **Silence counts, quietly.** A quest that was offered on a filed day and
  never touched moves its tags down a little — less than any reaction, because
  the app never asked the question out loud, but it is the one signal only the
  report has.
- **Sharing is the strongest thing a user does with a quest.** They did it and
  then put their name to it, so it is added on top of the reaction rather than
  instead of it.
- **The past has a ceiling, and the answers are above it.** `REPORT_CAP` is
  0.18; the strongest thing a user says at sign-up moves a category by 0.28.
  Three weeks of the same signal must not pin a number at 0 or 1, and a
  history must never outweigh what somebody actually told us.
- **A model that cannot forget cannot be surprised.** Each day's weight falls
  to nothing across `REPORT_WINDOW_DAYS`, so last month stops voting.

## Phase 6 — proof of break

Three changes. A quest used to be finished by saying so, which is fine while
the list is private and stops being fine the moment it is in front of other
people.

- **The camera is in the corner.** Every quest card, and every row under Done
  today, carries an *Add proof* button. Taking the shot marks the quest as
  well: photographing yourself doing a thing is the strongest way of saying
  you did it, and asking for the tap afterwards would be asking twice.
- **The picture is kept, unlike a prediction's.** A photo nobody can look at
  proves nothing to anybody, and showing it is the point. It is an object URL
  and nothing more — held by the open page, gone on reload, never written to
  storage and never carried into a report. Replacing a shot releases the one
  it replaces, or a long session of second attempts piles up images the
  browser cannot free.
- **Nothing reaches the crew on your word alone.** *Phase 10 took this
  further: nothing is **done** on your word alone either, and the switch's
  dead state went with the change, because a quest is on the Done list only
  because a photo was accepted for it.* The share switch is dead
  until there is a photo and says why, the standing "share automatically"
  choice waits for the photo rather than firing on *done*, and taking the
  photo back takes the post back with it. The rule lives in the store, not
  only in the screen that draws the switch, so "shared" means shown wherever
  it is read — the crew screen and the daily report included.
- **The crew is a feed, not a leaderboard.** One card per shared quest:
  whose it is, the picture, the quest. Still no scores and no ranking.
  *Reversed in phase 10. The feed is still a feed and still unranked; it now
  sits under a board that is explicitly one.*
- **An invented person gets an invented picture, and it says so.** There is
  no photograph for Marina and none is faked: `SampleShot` draws a seeded
  abstract tile in the category's colours with SAMPLE in the corner. The
  user's own posts carry their real photo, and that difference is the point
  of the screen.
- **The crew is not the feed.** Somebody who shared nothing still appears,
  under *Also in your crew*, or a quiet day would delete them.
- **A quest card can never show a photo.** Proving marks the quest, which
  takes the card off the list, so the thumbnail and the filename live in Done
  today. Code the screen cannot reach is the same thing as a bug.

## Phase 7 — the week

One change. The day already had a card worth posting; the week is the same
object with different numbers in it, so `weekCard` joins `reportCard` behind
one `ReportCard` type and both renderers draw either.

- **Only the days that were filed count.** A week averaged over days the user
  never lived would be a number about nothing. An empty day is a gap in the
  bars, not a zero in the average, and the card says `5 of 7` out loud.
- **A gap and a bad day must not look alike.** An unfiled day draws a sliver
  in the border colour; a day scored 3 draws a short bar in gold.
- **The same scale as a day.** `verdictFor` moved out of the scoring so a
  week averaging 55 gets the same word a day of 55 gets. Two cards a user
  holds side by side have to be comparable without being explained.
- **Neither renderer formats a date.** The card carries `when` already
  written — `8 December` or `2 – 8 December` — so the DOM preview and the
  canvas cannot disagree about what week it was.
- **A week is a fuller card, so it is drawn smaller.** Seven bars do not fit
  under a 260px number. With bars the top half shrinks, and a lower block
  that would land on the tiles is left out rather than printed over them:
  two things on top of each other are worth less than one of them alone.
- **A filed day keeps its card.** It is built from the report, not from
  today's score — the check-in does not survive a reload, and a day that is
  already filed should not lose its card because the user came back later.
- **The week is reachable without filing today.** You carries a button to it,
  because "how was my week" is not a question you should have to check in to
  ask.

## Phase 8 — wild cards, and a streak worth protecting

A challenge once a week that buys a day off. It needed something to buy the
day off *from*, and this app had spent three phases refusing to count one.

**The streak came back by the user's decision**, and the phase 3 rule is
reversed rather than quietly dropped. What it counts is filing the day — the
one act the app records. Not doing a quest, which is a suggestion and never
an obligation, and not breaking a prediction, which would reward being
interesting rather than turning up. There is still no badge for it.

- **Nothing is stored.** `streakFrom` derives it from the filed reports and
  the spent wild cards on every read, so no counter can drift away from the
  days behind it, and no rule change needs a migration.
- **An unfinished day has not been missed.** With today unfiled the run is
  measured from yesterday and is still alive. A streak that broke at
  breakfast would push the user to file early, which is the kind of number
  this app exists to be suspicious of.
- **It counts this user and nobody else.** The first version folded the
  sample fortnight in, and because that history is stored as offsets from
  today, yesterday was always covered: the streak read 14 whatever day you
  asked it, in 2026 or in 2030, and could never break. A number that cannot
  fall is not a streak, and a day off protecting it protects nothing. A
  check now holds it at zero for three dates years apart.

The card itself:

- **One a week, on a day the user does not pick.** The weekday is seeded
  from the week, the same rule the predictions follow, so it is the same
  card all week and a different one next week. Over a year the seed uses all
  seven weekdays and all eleven hard quests.
- **Hard, but never impossible.** It draws from `disruption: 3`, the hardest
  tier in the pool, and still passes the profile gates. "Medium to hard" and
  "impossible for you" are different things.
- **Hidden until its day.** Before it lands the card is a date and nothing
  else. Knowing what is coming would let somebody arrange the week around
  it, and a challenge you prepared for is a plan.
- **The first one lands on the day you joined.** Otherwise a new install is
  met with "come back on Thursday" — a poor first minute, and an invisible
  feature to anybody marking this.
- **A photo finishes it.** The same rule quests follow, and it matters more
  here: this is the only thing in the app that can be spent, so it is the
  one place where taking somebody's word for it would cost something.

And the day off:

- **A day off is a day without quests, and that means everywhere.** The
  ranked list is empty, which takes the group challenge and the "break it
  with" suggestions with it, and leaves a report with no offered quests for
  `learnedFrom` to read as disinterest. The challenge keeps its week either
  way: it is off the screen for the day, not cancelled. The quests already
  finished earlier that day keep their rows, because the sharing switch
  lives there.
- **The ledger is the one store that is read back.** *A second joined it in
  phase 11 — the bets — on exactly this reasoning, and both hold the same
  shape: what cannot be derived, and nothing that can.* `predictable.wildcards`
  holds what was earned and what was spent, because a reward the user cannot
  see is one they have to take on trust. The photo is not in it: like every
  proof here it is an object URL that dies with the page, and the token is
  the durable half.
- **One a week in, one day out.** The store refuses a second token for a
  week and spends the oldest unspent one, so the challenge cannot be farmed
  and a day off keeps costing a week.
- **Spending cannot be undone, so it takes a second tap**, like deleting the
  profile.
- **The number has to account for itself.** The streak counts a day off as
  turned up for, so the line on You names it as soon as there is one.
  Otherwise today sits in the total with nothing on screen explaining why.

Where these two live on screen:

- **The streak goes beside the name, not in a panel.** A target with an
  arrow in it and a number, next to the person it is about. A panel of its
  own gave a number about turning up the same weight as the week against
  last, which is a number about changing.
- **A broken run draws faint, never absent.** White at 30% in the dark,
  which is what it was asked for and what the dark screen wants; on the
  light theme's cream white at 30% is invisible, so the ink takes the same
  30% and reads as equally faint. A badge that vanished would say "this
  person does not have streaks", when what is true is "this person had one
  and lost it".
- **A small number still has to explain itself.** Tapping the badge on You
  says what the run counts, in the same sentence that is its label and its
  hover — three copies of it would eventually disagree.
- **A crew member's run is shown because they chose to show it.** The same
  shape the quests have had since phase 3. Nothing is ordered by it: the
  crew stays alphabetical, because any other order is a league table. *Half
  of this survived phase 10 and is the more important half: there is a league
  table now, and the streak is still not what it ranks.* The
  user has the same switch, off until turned on, and their number appears
  beside their own posts only because of it.
- **The wild card runs against the theme.** On cream paper it is the dark
  card; in the dark it is the bright one. Everything else on Today is a
  guess the user can take or leave, and this is the one thing the app asks
  for. The two palettes are written once each and mapped twice — the app
  wears one and the card the other — so "the opposite theme" is what the CSS
  says rather than a third copy of the colours waiting to drift.

## Phase 9 — one thing a week, put to the whole crew

The pair card from phase 3 could only ever name one person, and only when
that person had already done the quest. It is gone, and a group challenge
takes its place: one quest a week addressed to the whole crew, seeded by the
week the way the wild card is.

**The reading is the feature.** Taking the day's top quest and writing "do
this with your friends" over it would be the same list with a social word on
top. What makes it worth having is that the card says *why this one*, in a
sentence the user can check against the Crew screen. Four readings, rotated
so each gets its turn across a month:

- **catching-up** — two or more of them have done it.
- **first-for-everybody** — nobody has touched it.
- **back-on-it** — somebody who shows their run has lost it, and this is in
  their half of the day.
- **common-ground** — it sits in the part of the day the most of them share.
  The fallback, because it is the one reading that can always be made.

- **Nobody is ever shown as having joined.** There is no server and no way
  for Marina to accept anything, so the only claims on either card are the
  ones the data can back: what each person has already done, and what their
  own routine is about. "Done it" means that person has done that quest at
  some point, and the Crew card says so in as many words — a group challenge
  is exactly the feature somebody would assume sent a notification.
- **A broken run is only read from somebody who chose to show it.** The same
  rule the badge follows. Reading Nefeli's hidden number to tell the crew
  about it would be the app leaking on her behalf.
- **The week's challenge does not move when it is finished.** The pool is
  three of `rank`'s four rules — turned down, impossible, a like still
  asleep — and deliberately not the week's rest after finishing. With that
  fourth rule in, completing the challenge quietly swapped it for a
  different one, in the one week it most needs to stay put. Whether the user
  has done it is the card's business, not the pool's.
- **Two screens, two questions.** Quests asks *what and why*: the quest, the
  reason, the crew as a row of faces, who has already done it. Crew asks
  *who is in*: the same challenge person by person, the user's row first with
  the camera in it. Drawing one card twice would be a second copy of the same
  page.
- **It is finished the way a quest is**, because it is one. The photo marks
  it done and it lands under Done today with its sharing switch, which is the
  only route it has to the crew.
- **A week-long thing is done for the week.** `challengeDone` asks whether
  the user finished it inside its own week, not whether it is under Done
  today: one done on Tuesday is still done on Friday.
- **The crew data has to be able to say all four things.** Before any of this
  was written the crew was measured: seven quests have exactly two people on
  them and none has three, twenty-one have nobody, and one member shares a run
  that has broken. The check asserts each reading fires over a year, so the
  day somebody edits the crew and kills one of them, it says so.

## Phase 10 — proof, and a board to climb

Three changes the user asked for together, and they turn out to be one
argument: if a number is going to rank people against their friends, the
things behind it have to be worth something.

**The app is built on the assumption that a real model arrives later.** That
is the user's instruction and it is why the photo reviewer is an interface
rather than a function. `PhotoReviewer.review(photo, context)` is `async`
because the real one is a vision model at the other end of a network call;
the mock answers immediately and the screens are written for the wait either
way.

### A photo, and the app looks at it

- **"Did it" is gone.** It was a button that cost nothing to press, and a
  list of things people said they did is not worth putting in front of
  anybody — least of all now that the crew screen ranks them.
- **What the mock checks is real, and every answer is a number.** The file
  decodes; its shortest edge is a photograph's rather than an icon's; it was
  made today; the frame has more than one tone in it; and it is not a shot
  already accepted for another quest. The last is an average hash, which
  survives a resize and a re-encode, so the same picture sent twice is caught
  even after a trip through a chat app.
- **The question it cannot answer is in the list, not missing from it.**
  "It shows the quest" comes back `unjudged`, with a line saying a model
  would be asked whether this picture shows *that* quest. Passing it quietly
  would be decoration, and a check that always passes is not a check. When a
  model is connected it answers there and no screen changes.
- **A refusal has to be arguable.** `PhotoReview` folds the whole list away
  behind "What was checked" and leads with the failed one in the figure that
  failed it — "the frame varies by 0.0 levels of grey, which is a flat
  colour". This is the one verdict in the app that stops the user doing
  something, and a refusal without its reasoning is what every other screen
  here argues against.
- **The flat-frame floor is set low on purpose.** A photograph of a white
  wall is poor proof and still a photograph. Deciding that a wall is not the
  quest is the model's job, and that is the check waiting for one.
- **Decoding is kept apart from judging.** `photoFile` needs a canvas;
  `photoReview` needs nothing, so the rules that decide whether a quest counts
  can be read and checked with no browser near them. What crosses the line is
  sixty-four numbers, a size and a date — never enough to rebuild somebody's
  photograph out of a detail line that ends up on screen.
- **Withdrawing the photo withdraws the quest.** A finished quest is one with
  a photo behind it. This is what `questRecommender.undo` is for; taste and
  tag affinity stay where they are, because what the user learned about
  themselves by reacting is not undone by taking the claim back.
- **One path for all three.** Quests, the wild card and the group challenge
  submit the same way, because "a photo is what finishes it" has to mean one
  thing. It matters most on the wild card: that is the only thing in the app
  that pays out.

### The percentage says what it is a percentage of

The number on You, Today, Results and the shareable card is a
*predictability*, and most places it appeared said no such thing. Two bare
percentages side by side on Today could as easily have been confidences,
which is a different number about the same day. The card gains the word on
the eyebrow line **both renderers already draw**, rather than a new line:
the layout below the big number is measured from what is above it, so a line
added to one is a line that has to be added identically to the other.

### The leaderboard

- **It is a league table, and the reasoning that refused one is kept.** A
  board like this is a reason to perform for a number. What makes it
  defensible is which number it ranks.
- **Less predictable is higher.** You climb it with a day the model did not
  see coming — not by turning up, not by finishing the most quests, not by
  posting the most photographs. *Reversed in phase 12 by the user's
  decision: the board ranks the week's points and prints the predictability
  beside them. What this rule was protecting — that a board is only as
  defensible as the number it ranks — is why the points had to be given a
  ceiling first, and is written up there rather than deleted.*
- **The streak is printed and never sorted on.** That is the one thing
  keeping this from becoming an attendance chart, and the sample crew is
  arranged so it reads without explanation: Thanasis has no run and is top;
  Nefeli has thirty-one days, the longest on the screen, and is bottom.
  *Phase 12 took the sentence off the screen rather than rewriting it. The
  order is the points now, so where the longest run lands is the order's
  business and not the data's, and the board works it out — "the longest
  one here is 3rd on the board" — instead of printing a claim that was true
  of a sort it no longer uses.*
  Nefeli used to hide that number, and the person who most needed reading
  against her own run was the one whose run was not on the board, so she
  shows it now. Despina still hides hers, so the hidden case stays in the
  data and stays checked.
- **Predictability has no switch, unlike the streak.** A score people can
  hide is not a ranking. The board says so, and says which way round it runs,
  rather than leaving somebody at the bottom to work out that they are
  winning. *It is not the ranking after phase 12 and still has no switch: it
  is now the one number on the board that cannot be turned off and is not
  sorted on, which is the honest place for a number that is about the model
  rather than about the person.*
- **The user's own figure is the days they filed**, never the sample
  fortnight the You screen charts. *Still true of the predictability printed
  beside their name; their points are this week's, counted live.* That
  history is stored as offsets from
  today so it cannot go stale, which also means it cannot change, and a
  position on a board that cannot move is not a position — the same trap the
  streak fell into in phase 8. Until a day is filed the user sits at the
  bottom unranked, with "No days filed yet" rather than a zero, which up
  there would read as the best score on the board. *The unranked case went
  with the phase 12 reversal: zero points reads as what it is — a week in
  which nothing was finished — so everybody has a place from Monday
  morning, and what is missing for a new user is the predictability.*
- **Ties fall out alphabetically**, so the board never wobbles between
  renders. The same discipline the ranking has followed since phase 3.

## Phase 11 — bets

Two or three times a week, on days nobody picks, the app asks a question with
a price on it: will one of your crew finish one of today's quests? The odds
come off a reading of that person and nothing else, and the way to make money
is to read your friend better than the model does.

It is the first time in eleven phases that one of the model's numbers has
cost anybody anything, which is why every part of it had to be arguable.

### A fourth thing behind an interface

`FriendForecaster.forecast(member, quest)` returns a chance with the two
promises a prediction carries: a reason in one sentence and weighted
`signals`. The weights are not authored beside the arithmetic — each one is
that pull's share of the total pull, so they cannot drift away from it.

- **It reads only what the crew data can back.** The app knows five things
  about Marina and not one of them is her profile: there is no server and no
  account of hers. So the reading is whether they have done this one before,
  whether it falls in the part of the day they build around, and how far it
  breaks a routine weighed against how readable the model finds them. Asking
  the most predictable person in the crew for the hardest tier of quest is
  asking for the one thing they reliably do not do.
- **Thin evidence loses its swing.** Twelve days of Stavros is not the same
  evidence as forty-one of Nefeli, and a model that spoke about both with the
  same confidence would be lying about one of them. Under a month the whole
  reading is pulled back toward a coin flip, and the card says so in
  proportion to what the pull-back actually moved — not to how many days
  there were, because the same twenty-three days of Despina barely touch a
  reading that was already near the middle.
- **No clock in it.** Nothing the app knows about a friend changes with the
  date, and a parameter nothing reads is a form question by another name.
  What does change with the day belongs to the bet.
- **Nothing is ever a certainty.** The floor is reachable by a real reading;
  the ceiling is not reachable at all, which is the more interesting half.
  The clamp earns its place on the one input this service does not author —
  a member could arrive from a server with a predictability on the wrong
  scale, and a bet still has to be makeable on whatever comes back.

### The odds, and a book that takes nothing

- **`1/p` and `1/(1-p)`, and that is the whole pricing.** The two sides imply
  one chance between them: the book adds up to 100%, give or take rounding,
  because there is nothing here to take a cut for.
- **The odds are the odds on the number the card prints.** The chance is
  rounded to whole percent before they are taken from it, or the two halves
  of one card would disagree about the same reading.
- **Backing the obvious pays for the obvious.** Twenty points on a 95% friend
  comes back as twenty-one. That is the lesson the card is for.

### The result, and why it is drawn from the forecast

Nobody can tell the user what Marina did. There is no server and she is
sample data, so the outcome is **drawn from the forecast**, seeded by the
bet.

- **That is not a shortcut around the missing half.** It is the only
  arrangement in which the percentage on the card is a true statement about
  the thing it describes: asked over four thousand days, a friend read at 20%
  comes back done on 20% of them, and a year of the real bets lands within
  six points of the readings behind them. Resolving these by coin flip
  instead breaks seven properties, which is the suite saying the number had
  become decoration.
- **The answer is not in the object before it is on the screen.** `didIt` is
  null until the bet resolves, rather than sitting in the page at breakfast
  for a curious user to read out of it.
- **Their day does not wait for the bet.** The draw does not know whether
  anybody backed it.

### What it is played with

- **Points, because they are already what a day pays out.** A new user starts
  on a float of a hundred, stated on screen rather than arranged quietly.
- **Nothing is stored that can be derived.** `predictable.bets` holds the
  choice and the terms it was taken at; whether it won, what it paid and what
  the balance stands at are worked out on every read. The odds and the chance
  go in with the choice because a later build with different crew data must
  not be able to re-price a bet somebody has already placed, or re-roll its
  result.
- **A bet you cannot lose is not a bet.** The stake leaves the balance the
  moment it is placed, and placing takes a second tap, like spending a wild
  card.
- **Predictability is not money.** Points and predictability are different
  numbers about the same day and only one of them can be bet. The check
  states it the only way it can be stated: two sets of filed days with the
  same points and wildly different scores have to give the same balance.
- **A day off takes the bet with it.** A day the user bought off is a day the
  app does not ask them for anything, and this is the one thing here that
  asks for something back.

### On screen

- **Hidden until it lands**, for the reason the wild card is: knowing which
  friend is coming would turn a read into a plan. That nearly shipped
  backwards — the first version kept the name out of the headline and then
  named them in the footer two paragraphs down.
- **It is a notification that admits it is not one.** A push notification
  needs a server, so this is the notification as a mockup can honestly
  deliver one: in the app, with the time it would have been sent printed on
  it.
- **The clock can be moved, and the card says so.** A bet that resolves at
  nine in the evening cannot be shown to anybody at eleven in the morning,
  and "come back tonight" is an invisible feature to whoever is marking this.
  The control is labelled sample data, it only runs forward, it moves nothing
  but this card, and how far it has been pushed is printed beside it. A moved
  clock the app did not mention is the one thing here that would be a lie.
- **The price is on the button that takes it.** A bare pair of odds above the
  buttons read as a score rather than a price. What a bet costs and what the
  user has are printed at the moment of deciding, not on another screen.
- **A refusal says which refusal it is.** `no-bet`, `upcoming`, `closed`,
  `placed`, `short` — in words, not as a greyed-out button. The same stance
  the photo reviewer settled on in phase 10, and `placed` is checked first so
  somebody who already took the bet sees their bet rather than a reason they
  cannot take it.
- **One renderer for weighted evidence.** The signal list is a component
  shared by the prediction card and the bet card: two of them would
  eventually disagree about what a weight looks like.
- **The pool rule is written once.** Three of the four things that take a
  quest out of the day's list are the user's own answers and hold for
  anything drawing on the pool, so `isOpenTo` and `stillOpenTo` live in the
  recommender and `isAvailable` adds the fourth. The challenge and the bets
  read the same three.
- **The quest is picked by a seeded order over the pool, not an index into
  it.** Turning down an unrelated quest must not quietly make today's bet
  about a different one — phase 9 learned that about the group challenge, and
  the index version breaks eighteen properties here.
- **The crew are sorted before they are shuffled.** The bet's friend was
  being chosen from the crew in whatever order the caller held them in, and
  the Crew screen keeps them alphabetical while the data file does not, so
  the app and the checks were betting on different people. Nothing visible
  was wrong on either side, which is the kind of bug the sample data is
  arranged to produce.

## Phase 12 — the day is worth ten

The points had never been worth anything. They came off each broken
prediction's confidence, with proof adding half as much again, which meant a
day was worth whatever the model happened to be sure about that morning and
a week was worth nothing in particular. Then phase 10 put a board in front of
them. A number nobody can state the ceiling of is not something to rank
people on, and the user's answer was to give the day one: **however many
quests a day holds, the day is worth ten, collected over the week.**

Three decisions came with it, all the user's:

1. **The board ranks the week's points**, reversing phase 10's "less
   predictable is higher". The predictability is still printed, and is now
   the one number up there that cannot be hidden and is not sorted on.
2. **The bets are played for quest points** rather than for a float: the
   quest's own worth to the friend it is about, won or lost in full.
3. **The Quests screen shows the day's quests**, not eight suggestions.

### What a quest is worth

Every quest in the pool carries a `worth` of 2 to 5, authored beside it. It
is the quest's difficulty and nothing else — not its category, not how well
it fits this user, not how much the model would like them to do it.

- **The worth is a property of the quest, not of the ranking.** The hardest
  tier pays most whoever is offered it; a quest that fits you perfectly pays
  what it pays anybody. The ranking decides what you are *shown*, which is
  already its whole job, and letting it also decide what you are *paid* would
  quietly make the recommender a scoring system.
- **The pool has to be able to make a day.** Seven multisets of {2,3,4,5}
  sum to ten in two to five parts, and a day is one of them. If the pool ran
  short of a worth the day's shape would be unbuildable and the arithmetic
  would fail silently — so a check holds that every shape can be filled from
  the pool as it stands, not merely that the shapes exist.

### The day that adds up to ten

`questsForDay` takes the ranked list and cuts it to a day: a shape is chosen
by a **seeded order over all seven shapes**, and the first one the ranked
quests can fill is the day. Not the first shape that happens to fit, which
would be an index into whatever is available and would move when something
unrelated moved — the same lesson the group challenge learned in phase 9 and
the bets learned in phase 11.

- **The day is worth ten whatever shape it takes.** Two quests of five or
  five quests of two: a day the user finishes is ten either way. That is what
  makes a week comparable with another week and one person's board row
  comparable with another's.
- **A finished quest does not free up its slot.** This was the bug the check
  suite found, and it was a real one: a done quest rests for a week, so the
  pool it left behind refilled its place and the day asked for ten *again* —
  unlimited points for anybody who finished early. The day is now anchored to
  the morning's list, and the only things carried forward from the live state
  are the two reactions that mean *not this one*. Restoring the old behaviour
  breaks eight hundred and forty properties.
- **The day holds still while you read it.** Reacting to a quest, liking one,
  finishing one: none of them reshuffles what today is worth. A number that
  changed while the user was looking at it would be unarguable, which is the
  opposite of everything else here.

### The week, and what the board ranks

`weekPointsFrom` derives the week from the filed reports plus today, live. It
is a week rather than a running total because that is what the points are
for: a board that ranked an all-time pile would be unclimbable by anybody who
joined late, and a week resets on Monday for everybody.

- **An unfiled past day asked for ten and paid nothing.** The alternative —
  leaving it out of the denominator — would make a week of four lived days
  look identical to a perfect week, and the one number the user most needs to
  see is the gap.
- **The crew get a week the only way they honestly can.** Each member is
  given a day of quests by the same `dayFrom`, and whether they did each one
  is drawn from `friendForecaster` through the bets' own `outcomeFor`. So the
  board, the bet card and the crew screen cannot come back with different
  answers about the same person on the same day, and the percentage on a bet
  card stays a true statement about the thing it describes.
- **A day counts for the crew once it has resolved**, by the same evening
  minute the bets use. Marina's today is as unfinished as the user's.
- **The streak is still printed and still not sorted on.** Phase 10's rule
  survives its own reversal: what ranks is the points, and what the board
  refuses to rank is the turning up.

### The bets, in quest points

The odds are gone. So are the stake, the float, the balance and the ledger.
A bet is now played for **what the quest pays the friend it is about**: read
them right and you take that number, read them wrong and the same number
comes off you, and it costs them nothing either way.

- **The quest comes off their day, not the user's list.** A quest that was
  never put to Despina pays Despina nothing whatever she does, and the
  sentence on the card would be false. This also puts the bet out of the
  user's reach entirely: turning down any quest in the pool — or all
  forty-eight — leaves today's bet exactly where it was.
- **It is only asked where the model is unsure**, between 35% and 65%. A
  symmetric payout makes agreeing with the app correct at every other
  reading, and an app that pays people to trust it is arguing the opposite of
  everything else in this project. Some bet days now find nothing in the band
  and carry no bet at all; the check holds that this happens *and* that most
  days still carry one, because a rule the sample data can never exercise is
  indistinguishable from a comment.
- **Ten is the ceiling for the quests, not for the week.** A won bet goes on
  top and a lost one comes off, so the user is the only person in the app
  whose week can pass seventy or fall below nothing — they are the only one
  who can bet. The board says so rather than leaving the odd row out to be
  worked out.
- **`short` is gone with the stake.** With nothing held back there is nothing
  to be short of, and a week in the red is a week, not a locked door.
- **The terms still go in with the choice.** `worth` replaces `odds` in the
  stored bet for exactly the reason the odds were there: a later build with a
  reweighed pool must not be able to re-price a bet somebody already placed.
  Bets stored by phase 11 do not satisfy the validator and are dropped on
  load, which is what that validator is for.

### What moved on screen

- **The quest badge is what it pays**, where the rank used to be. The rank
  was the recommender showing its work, and it had a screen of its own for
  that; the number on a card the user is deciding about should be the number
  that decides it.
- **One card on You.** The float, the ledger and the separate points panel
  are one week: the total, the days as bars, what the quests paid, what the
  bets did to it, and the bets themselves. Two cards about one week is two
  places for the arithmetic to disagree.
- **Each side of a bet prints its own half of the price.** The price is the
  same number on both buttons now, and two identical sub-lines read as a
  rendering mistake rather than as symmetry, so one says "+4 if they do" and
  the other "+4 if they don't".
- **Quests shows the day, and says what it is worth.** "Today pays 10 · 4 so
  far" at the top, and a finished quest keeps a one-line receipt rather than
  a full card, because what is left to decide about it lives under Done
  today.

### A figure with no window on it

Asked afterwards whether the percentage on the profile was the week or the
whole of the user's time in the app, the honest answer was *both, in
different places* — and that is not an answer a screen should give. The
weekly pair on You reads the sample fortnight, the chart under it averages
that same fortnight, and the board read the days actually filed. Three
numbers, one phrase.

The user's decision was to keep all of them and make the profile card carry
the one that was missing: **how predictable the model has found this person
over the whole time they have used the app**, however many weeks or months
that is.

- **It is the board's number, not a fourth one.** `lifetimeFrom` holds both
  the average and the count of days it is over, and `leaderboard` reads the
  same function. Two screens printing "how predictable you are" off two
  different averages is the thing this was asked about in the first place.
- **No window, which is the whole point.** The week is a week and the
  fortnight below it is sample data stored as offsets, so it says the same
  thing in a year. This one is the only one of the three that can still have
  something new to say in March. A check holds it: ten days from months back
  weigh exactly as much as ten from last week, over a fixture big enough
  that a seven-day cut would be caught by weight rather than by presence.
- **Nothing filed is a dash, never a zero.** The same rule the board settled
  on in phase 10, for the same reason: a zero up there reads as a score.
- **Under the name, not beside it.** Three things in the name's row — name,
  streak badge, figure — left a twelve-letter name reading "Ni…" at 320px,
  on a card whose first job is to say who this is. Under it, the figure also
  has the room to say what it is over, which beside it it did not.
- **Each of the two says where the other is.** The week's card names the
  figure at the top of the screen; the figure prints the days it covers.
  Only one of them prints the count, so they cannot disagree about it.

### Where the clock lives now

`betClock.ts` is new and holds nothing but the bets' timetable. The crew's
week needs the evening minute to know whether a day has answered, and the
bets need the crew's draw: neither module should have to import the other, so
the clock came out and `outcomeFor` went to the crew, which is whose draw it
is.

## The copy pass — six steps over the whole interface

Twelve phases of features had left about 3,350 words of interface copy,
most of it 40-to-60-word muted paragraphs at the foot of every card, with
the same facts repeated across five screens. The user's instruction was to
cut what is not needed, make the vocabulary literal, and shorten what
genuinely needs explaining for somebody who does not know the concept.

Six steps, one commit each: Today and the bet card; Quests; Results and the
report; You, the week card and the board; Crew and the entry flow; then this
section and a sweep of everything the five steps did not touch.

**The interface went from 3,356 words to 2,865. The explanatory prose — every
run of twelve words or more, which is the paragraphs and never a label, a
heading or a button — went from 1,484 to 866: 41% of it is gone.**

### The budget

Set in step 1 and applied to every step after it. A screen's subtitle is
under 14 words; a card's headline under 10; a supporting line under 16; a
footer is one line at phone width. Anything longer lives behind a disclosure
the user chose to open — the Explainer on Today and Results, and the streak
badge on You. Those three are the only places a paragraph is still allowed
to be a paragraph, because the user asked for it.

### The rules it settled

- **Say it once, on the screen that owns it.** "Every day is worth ten"
  belongs to the card that adds the week up, which is on You. Quests printed
  it again under a heading that already said "Today pays 10", above badges
  that add up to ten in front of the reader. The same for the day going to
  the model: Results says it where the button is, and Report no longer says
  it again in the next breath.
- **Delete what the layout already says.** The board's footer was 85 words
  and four facts deep; two of them were drawn rather than written. "Points
  this week" sits in gold over the points column, which says what the order
  is, and the percentage under each name is small and grey, which says it is
  not. Those sentences went, and nothing a reader can see changed.
- **A reaction message is read, because it appears under the user's thumb.**
  They were the longest-serving prose in the app and the most often read.
  Finishing a quest said it paid, that it stays on today and that it rests
  for a week; it now says "finished, +4 points", and the Done today section
  says the rest where the quest now is.
- **Literal beats clever, except where the word is the concept.**
  *Filed* became *saved*, "the day pays ten" became "10 points a day", a
  quest's badge reads "4 pts". *Predictable* and *predictability* stay: they
  are the app's name and its whole argument.
- **Honesty lines are kept and cut, never dropped.** Every claim about there
  being no server, nobody notified and nothing stored survives this pass at
  about half its length. The group challenge's is the one still at nineteen
  words, because a group challenge is exactly the feature a user assumes sent
  somebody a notification.
- **Shortening changes meaning, so read the result.** Cutting the "not today"
  reaction produced "skipped. It stays on today" — a sentence arguing with
  itself. Skipping got its own line instead.

### Two things the pass found that were simply wrong

Neither is a length problem. Both had been on screen for a phase or more.

- **Every proof line on Results ended "· half again".** That was the
  multiplier phase 3 gave proof, and phase 12 deleted it when the points
  became the quests'. The label went on promising a bonus that no longer
  existed. A user who backed up a break and then looked for the extra would
  have found nothing and been right to distrust the next number too.
- **The best break on the shareable card read "…two minutes of waking. — it
  was 95% sure."** Prediction statements are authored as sentences, so the
  dash was landing after a full stop. `sentence()` in `reportService` takes
  the stop off; both renderers read from there, so the DOM preview and the
  canvas were wrong together and are fixed together.

### What the sweep covers

The last step re-reads every screen and component and lists every run of
seventeen words or more still standing. Nineteen were left, and all of them
are deliberate: the two Explainer summaries behind their disclosures, the
swipe deck's aria-label, which a screen reader needs in full, and the
honesty lines. The reason sentences in `services/` — why the model believes
a prediction, why a friend is priced where they are — were left alone
entirely. They run 14 to 19 words each and they are the content, not the
packaging.

## The audit before hand-in

A sweep over everything the twelve phases built, asked for in the user's
words as: check every function, find the gaps, make a lot of combinations.
It ran as a throwaway harness bundled the way the checks are — twenty-four
generated profiles crossed with sixty days each, every reaction on every
quest of every day, forty-day worn states, four clock hours, 560 report
cards, 560 week cards, 560 boards, every crew member forecast against every
quest. Three things came back, and all three were real.

### "More like this" could take a quest off the day

The worst of them, because the screen said so in those words: *"Say no
once" — more like this, so it is off today.*

`selectionState` is what keeps the day still while the user reads it. It
read today's reactions and nothing else, filtering them to the two that
mean "not this one". That filter did not merely ignore a 'more' — it
**erased what the quest had been standing on**. A like that has come round
is on the day because it is still marked `liked`; pressing "more like this"
wrote `more` over that, `isReturningLike` went false, the 0.3 return bonus
went with it, and the quest the user had just asked for more of fell off
the day. `skipped` and `done` did the same.

It is the morning's standing first now, with today's answers on top, and
only the two removing reactions from either. Over twelve hundred lived days
the five reachable (reaction, outcome) pairs are now exactly the five the
screen has sentences for. Reverting the fix breaks a hundred and eighty
properties.

### A day is filed once, and the day goes on

The report is the day written down at the moment the button was pressed.
Finish a quest afterwards and those points reached the Quests card and
nowhere else: the week read the snapshot, so the card said "4 so far"
directly above a week that did not have the four in it, and at midnight
they were gone for good.

Two halves to the fix. `weekPointsFrom` reads **today live whether or not
it has been filed** — a past day is the filed figure, because a past day
cannot move. And the provider brings the record up to date when the day
moves under it, which is not a second filing: the store is keyed by day and
replaces, so there is still one report per day.

### A report is read the way it was written

`pointsIn` and `worthIn` re-added the report's quest list instead of
reading its own `points` and `outOf`. That is the same arithmetic
`collectReport` does when it writes them, right up until a stored report
says one thing in its headline and another in its list — and then the week
quietly believed the list. A filed day reading "6 of 10" with an empty
quest list counted as nothing at all: the week shrank, the board row with
it, and nothing on screen could have told the user why.

The headline is the record now. The validator was tightened in the same
pass: `outOf`, and a quest's `ofTheDay` and `worth`, arrived in phase 12,
and a report written before them cannot answer what its day asked for, so
it is dropped rather than counted as a day worth nothing. The bets'
validator drops a phase 11 bet for exactly this reason.

### Two more, from the same audit

Found after the first three were written up, and the second of them is a
bug the first fix introduced.

**A wild card could be spent on a day already saved.** A day off is a day
the app does not ask for anything, and a saved day has already been asked
and answered: its quests are in the record, its points are counted, the
streak has its day. Spending the week's one token there bought nothing and
still cost a week — and because a day off empties the day it lands on, it
took the points earned before saving off the record with the quests they
came from. `dayOffRefusalFor` refuses it in words now, the way a bet and a
photograph are refused, and the guard sits with the action in the store
rather than only on the button.

**A finished quest lives in a photograph the open page is holding**, which
is phase 6's rule and the reason the first fix needed a second half. Making
the week read today live meant that after a reload — photographs gone, so
nothing finished as far as the session knows — the week forgot four points
the record still had, just as badly as reading the snapshot had forgotten
them. So today is now whichever of the two knows more of it: both numbers
come from quests actually finished, so the higher cannot invent a point,
and the pair is taken from one side rather than mixed.

That left one more hole, the worst of the five if it had shipped: bringing
the record up to date fired on *any* difference, so checking in again after
a reload would have written the empty day over the full one and lost it for
good. **The record only ever goes up.** A day's points are earned, nothing
here is allowed to un-earn them, and a session that has lost its
photographs is the last thing that should be trusted to.

- **One day is one number.** The Quests card printed the live figure beside
  the week, which put two answers about today on a single line — "0 so far"
  next to a week with four of today's points in it. `dayPointsLive` is the
  session's view and feeds the record; `dayPoints` is what the week counts,
  and it is what every screen prints.
- **Trusting the record means bounding it.** `pointsIn` reading the
  report's own figure is right, and it moved the arithmetic onto untrusted
  JSON: while the week re-added the quest list it was bounded by it, and
  afterwards `"points": 999` in localStorage was 999 on the board, a
  negative `outOf` printed "0 of -10", and one `NaN` turned the whole week
  into one. The validator bounds every number it keeps — nothing negative,
  nothing infinite, no day paying more than it asked for, no predictability
  outside 0 to 100. A number that cannot be true of a day is not one this
  app will print.
- **A fraction comes from one side of the day.** `got` and `of` are
  printed next to each other and read as one number, so pairing what the
  record remembers with what the live day asked for gives "4 of 0" — a day
  finished four points of, saved, then bought off with a wild card. The
  store reads both from the week's own row, and a check holds that no row
  ever pays more than it asked for.
- **A verdict is a word, not a colour and a glyph.** The photo reviewer's
  checks are written as claims — "Big enough to show anything", "Taken
  today" — because that is what each one asks. On a failed check that put
  the claim and its contradiction in one line, which scans as the check
  having passed and the detail arguing with it. The pass or fail is printed
  in words now, which is what the screen reader was already being told.

### What the sweep did not find

Worth writing down, because a sweep that only lists what broke reads as if
everything else was untested. Across those combinations: every day's quests
summed to ten or to the documented best effort and never over it; no quest
appeared twice in a day; every profile on every day got three predictions
with a reason, a confidence in range and signals summing to one; no card,
report, board row or forecast came back with an undefined, an empty string
or a NaN; the user's email and the text of a written note never reached a
stored report or a shareable card; every bet paid its quest's worth both
ways and was only ever asked inside the 35–65% band; every crew week came
back inside nought to seventy with uncounted days paying nothing. The
browser pass walked the entry flow on a scratch profile, the photo reviewer
accepting and refusing — including the same shot twice, which it catches by
hash — the wild card from live to won to spent, the day off taking the bet
and the suggestions with it, and all four tabs at 320px in both themes.

## The checks

`npm run check` bundles `checks/run.ts` with esbuild and runs it on node. No
test framework: each file states properties about the services out loud and
the harness counts them, so the output reads as an argument rather than as a
list of green ticks. Thirty-two checks, a little over twenty-eight thousand
properties. The bundle is ESM rather than CJS so a check file can use
top-level await: `PhotoReviewer.review` is async, and a suite that could only
reach synchronous services would quietly stop covering it the day a real
model arrives.

```
achievements  badges are for range and nerve, never for turning up
coldstart     the swipe deck: one per category, a taste sample not a rejection
coverage      every profile on every weekday still gets three predictions
crew          the invented people, and the claims the screen makes for them
exclusive     "None of it" rules out the rest
filters       requires / avoid / avoidWhen, and what each one is for
followup      the evening's questions, and what they lift
learned       learnedFrom: the cap, the decay, silence as a signal
liked         a like hides the quest and brings it back unpredictably
links         every id that points at something points at something real
peers         the peer line is said only where two of them did it
photo         what the reviewer can honestly check, and what it cannot
proof         what proof is allowed to touch, which is nothing but the badge
quests        the pool itself: tags, gates, templates, categories
reading       the model's three claims, each one correctable
report        the day collected, and what it deliberately drops
badge         a run is shown because its owner chose to, and ranks nobody
board         the week's points rank, the streak never does, and the
              figure on the profile is the board's own, with no window
challenge     the group challenge: all four readings, each one true
forecast      reading a friend, and whether the data can price a bet at all
bets          the schedule, the band, the draw, and the week behind it
worth         what each quest is worth, and that the day can always be made
day           the day that adds up to ten, and holds still while you read it
points        ten a day, from the quests and from nothing else
crew points   everybody's ten-point day, drawn from the reading of them
sharing       off by default, and no photo in the filed report
streak        what counts as turning up, and that the number can fall
variety       the head spans categories, the tail is score order
week          the weekly card's arithmetic
wildcard      one a week, hard but possible, spent once
weekly        this week against last, on a day's scale
yesterday     the first questions coming straight back as predictions
```

Rules the suite is built on:

- **A check states a property, not a procedure.** `assert(label, condition,
  detail)` — the label reads as a sentence about the app, and a failure prints
  the detail that made it false. Nobody reads a stack trace to learn what the
  app was supposed to do.
- **The data is checked, not only the code.** Half of these hold the shape of
  the sample data, because a feature nothing in the data can trigger is
  indistinguishable from a broken one. That is why `peers` asserts that two
  crew members loved the same quest and `weekly` asserts that last week
  missed a category. It is also how the unbreakable streak was caught: the
  code was right about every day it was given, and the days it was given
  made the answer meaningless.
- **A failing check is a question, not a verdict.** Three of the first
  failures were the checks asserting the wrong property: the ranking is
  deliberately not score-sorted at the head, and `likedByPeers` is a count
  that is usually zero rather than a claim. Read the service before changing
  it.
- **The suite is type-checked with the app.** `tsconfig.checks.json` is a
  third project in the build, so `npm run build` compiles `checks/` too.
  Adding it found four fixtures setting `identity.fullName`, which is not a
  field, and two gender values that do not exist — checks nobody type-checks
  are checks that quietly stop testing what they name.
- **It lives in the repo.** The first version of this suite was written in a
  scratch directory and lost to a system cleanup mid-session. Whoever marks
  the assignment can run it with one command.

## Accessibility notes

- The focus ring is the app's own gold, set with longhands. The browser's
  default ring renders near-black and vanishes against the dark theme.
- Nothing is signalled by colour alone: ✓/✕ on results, a pill on the active
  tab, text labels on the check-in toggles.
- `prefers-reduced-motion` cuts every transition, including the screen
  entrance and the swipe deck's throw.
- The swipe deck is never only a gesture: every card carries two labelled
  buttons and answers the left and right arrow keys.

## Running it

```bash
npm install
npm run dev              # http://localhost:5173
npm run check            # the check suite: 32 checks over the services
npm run build            # tsc -b && vite build  -> dist/
npm run build:standalone # one self-contained HTML -> Predictable.html
```

**Opening the HTML directly never works for the dev build.** `index.html` is
an empty shell that loads `/src/main.tsx`: browsers do not run TypeScript, and
the leading slash points at the filesystem root. Even the built `dist/` fails
on `file://`, because a browser will not fetch a `type="module"` script from
there. Only `build:standalone`, which inlines everything into one file, opens
by double-click — that is the build to hand in or put on a USB stick.

## History

The original brief referenced an existing `index.html` mockup and `README.md`
as the source of truth for flows and content. Neither was present in the
folder, so this project was built from the brief instead. The folder also holds
an unrelated video-export project; Predictable lives in `predictable/` to keep
them apart.
