# Predictable

An AI predicts three things you will do today. Your job is to prove it wrong.

A mobile-first interactive mockup, built for a university project. Everything
on screen is sample data: no model is running, nothing is uploaded, and the
answers you give it stay in your own browser.

## Running it

```bash
npm install
npm run dev     # http://localhost:5173
```

```bash
npm run build   # type-check and bundle into dist/
```

```bash
npm run check   # the check suite: 32 checks over the services
```

### A copy that opens by double-click

```bash
npm run build:standalone
```

Produces `Predictable.html` in the project root: one self-contained file,
about 440 KB, with the CSS and JavaScript inlined. It is deliberately not
called `index.html` — the source and the `dist/` build already use that name,
and opening the wrong one shows a blank page. Open it from anywhere — a USB
stick, a shared drive, a machine with no Node installed.

The ordinary `dist/` build does **not** work this way. A browser refuses to
fetch a `type="module"` script over `file://`, so double-clicking it shows a
blank page however the paths are written. Inlining the script avoids the
fetch altogether.

Headings fall back to Georgia if the machine is offline, since the webfont
comes from Google Fonts.

It is designed for a phone. On a desktop browser it renders inside a
phone-shaped frame; narrow the window below 640px and it goes full screen.

## The two mechanics the assignment asks for

**Predictive model.** Each day brings three predictions, each with a
confidence and the reasoning behind it. Opening a card shows the weighted
signals the call was built from and what would count as breaking it. The
day's score is weighted by confidence: breaking a prediction the model was
90% sure of counts for far more than breaking a coin flip. Twenty-eight
seeds fill three daily slots, so tomorrow is not today.

**Recommender system.** Forty-eight side quests are ranked against a taste
profile. React to one and the list reorders in front of you — the app says
where the quest moved to and why — and the underlying profile shifts with it,
which you can watch on the You screen. Turning one down removes it; finishing
one rests it for a week; the top three always span different categories.
What you are shown is a day rather than a list: two to five quests whose
worths add up to ten, however hard they are.

**The two are joined.** Every quest names the predictions it breaks, so a
prediction card suggests one and a quest says which of today's guesses it is
aimed at.

## Two more models, mocked on the same terms

**The photo reviewer.** A quest is finished by a photograph, not by saying so.
The app looks at the picture: that it decodes, that it is a photograph's size
rather than an icon's, that it was taken today, that the frame has more than
one tone in it, and that it is not a shot already used for another quest.
Whether the picture actually shows the quest comes back marked *unjudged*,
with a line saying a model would be asked — a question it cannot answer is
printed rather than quietly passed.

**The friend forecaster.** How likely one of your crew is to finish a given
quest, read from what they have done, what their day revolves around, and how
far the quest breaks a routine. It shows its working like a prediction does,
and both the bets and everybody's week on the board are drawn from it.

All four sit behind interfaces in `src/services/types.ts`. Swapping in a real
model is a change in one file and no screen knows.

## What is built on top of them

- **Check in, and get the day scored.** Line by line, with how surprising each
  outcome was, then a card worth posting — a 9:16 image drawn on a canvas and
  handed to the system share sheet. The week is the same card with seven bars.
- **Wild cards.** One hard challenge a week, on a day you do not pick. Finish
  it and you earn a day off: no quests, and your run holds anyway.
- **One thing a week put to the whole crew**, chosen by reading where you all
  stand — who has done it, who has not, whose part of the day it is.
- **Ten points a day, collected over the week.** Every day is worth ten
  between its quests, whether it holds two of them or five, so one week is
  comparable with the next and one person's week with anybody else's.
- **One figure with no window on it.** The profile card carries how
  predictable the model has found you over every day you have filed, however
  many months that is — the same number the board prints beside your name.
  The week and the fortnight chart below it are the other two, and each says
  which it is.
- **A leaderboard of the week's points.** How predictable the model finds
  each of you is printed beside your name — the one number up there that
  cannot be hidden and is not what the board sorts on. Everyone's run is
  printed too, and nothing is ranked by it.
- **Bets, two or three times a week.** Will one of your crew finish one of
  *their* quests today? It pays what that quest pays them, and costs you the
  same if you read them wrong, while costing them nothing either way. The app
  only asks where its own reading is near a coin toss: with a payout that
  even, agreeing with the model anywhere else would be free points, and an
  app that pays you to trust it is arguing the opposite of this one. Nobody
  can tell you what an invented friend did, so the result is drawn from that
  same percentage — the only arrangement in which the number on the card is
  true of the thing it describes.

Nothing claims to have been sent anywhere. There is no server: a bet's
notification is the card itself with the time it would have been sent on it,
and the crew cannot be told anything, so nothing says they were.

## Screens

Onboarding · Sign-up · Lifestyle · Swipe deck · The reading · Today ·
Check-in · Results · Report · Quests · Crew · You

## How it is put together

React 19, TypeScript, Vite and Tailwind CSS 4, with Playfair Display for
headings. No router: screen state lives in `App.tsx`, which keeps every
transition visible in one place.

```
checks/        the check suite: `npm run check`
src/
  data/        all sample data, typed
  services/    prediction, recommendation, photo and forecast logic
  store/       the day's state
  screens/     one file per screen
  components/  shared UI
  theme/       light / dark / system
```

Screens never touch `src/data` — they read from services only, and they do not
compute.

## The checks

`npm run check` runs thirty-two checks over the services: a little over
twenty-eight thousand properties, with no test framework. Each one states something
the app is supposed to be true of and walks the real sample data looking for a
case where it is not — including properties about the data itself, because a
feature nothing in the sample data can trigger is indistinguishable from a
broken one.

## The copy

Twelve phases of features left about 3,350 words of interface copy, most of
it muted paragraphs at the foot of every card saying the same things on five
different screens. A six-step pass cut the explanatory prose — every run of
twelve words or more — by 41%, to 866 words, under a budget that keeps a
subtitle under 14 words and a card's footer to one line at phone width.

What survives is what the layout cannot say by itself, plus the honesty
lines: there is no server, nobody was notified, the photo is gone on reload,
these people are invented. Those were shortened, never dropped.

`CLAUDE.md` holds the project's conventions and the decisions behind them.
