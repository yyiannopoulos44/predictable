# Predictable

An AI predicts three things you will do today. Your job is to prove it wrong.

A mobile-first interactive mockup, built for a university project. Everything
on screen is sample data — no model is running and no data is collected.

## Running it

```bash
npm install
npm run dev     # http://localhost:5173
```

```bash
npm run build   # type-check and bundle into dist/
```

### A copy that opens by double-click

```bash
npm run build:standalone
```

Produces `Predictable.html` in the project root: one self-contained file,
about 290 KB, with the CSS and JavaScript inlined. It is deliberately not
called `index.html` — the source and the `dist/` build already use that name,
and opening the wrong one shows a blank page. Open it from anywhere — a USB stick, a shared
drive, a machine with no Node installed.

The ordinary `dist/` build does **not** work this way. A browser refuses to
fetch a `type="module"` script over `file://`, so double-clicking it shows a
blank page however the paths are written. Inlining the script avoids the
fetch altogether.

Headings fall back to Georgia if the machine is offline, since the webfont
comes from Google Fonts.

It is designed for a phone. On a desktop browser it renders inside a
phone-shaped frame; narrow the window below 640px and it goes full screen.

## The two mechanics

**Predictive model.** Each day brings three predictions, each with a
confidence and the reasoning behind it. Opening a card shows the weighted
signals the call was built from and what would count as breaking it. The
day's score is weighted by confidence: breaking a prediction the model was
90% sure of counts for far more than breaking a coin flip.

**Recommender system.** Forty-two side quests are ranked against a taste
profile. React to one and the list reorders in front of you — the app says
where the quest moved to and why — and the underlying profile shifts with it,
which you can watch on the You screen. Turning one down removes it; finishing
one rests it for a week; the top three always span different categories.

**The two are joined.** Every quest names the predictions it breaks, so a
prediction card suggests one and a quest says which of today's guesses it is
aimed at.

## Screens

Onboarding · Today · Check-in · Results · Quests · Crew · You

## How it is put together

React 19, TypeScript, Vite and Tailwind CSS 4, with Playfair Display for
headings.

```
src/
  data/        all sample data, typed
  services/    prediction, recommendation and profile logic
  store/       the day's state
  screens/     one file per screen
  components/  shared UI
  theme/       light / dark / system
```

The two mechanics sit behind the interfaces in `src/services/types.ts`.
Screens never touch `src/data` — they read from services only — so a real
model can replace the mocked one without any screen changing.

`CLAUDE.md` holds the project's conventions and the decisions behind them.
