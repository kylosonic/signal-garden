# Reddit Game of the Day submission copy

## Project name

Signal Garden

## Tagline

Ten moves. One strongest path. A new garden every day.

## Elevator pitch

Signal Garden is a daily 5x6 route puzzle for Reddit. Players guide a redbud
from the bottom-left corner to the beacon using only east and north moves while
collecting energy and dew bonuses. Every UTC day creates one deterministic
board, so every player competes on the same objective route.

## What it does

- Generates a fresh board each UTC day without storing a puzzle answer.
- Enforces a legal nine-step route from the redbud to the beacon.
- Scores energy plus three possible dew bonuses and computes the optimal score.
- Allows one official submitted route per player per day.
- Ranks players in a Redis-backed daily leaderboard.
- Tracks consecutive-day streaks.
- Publishes a source/dest-identifying perfect-route share card.
- Offers reset, undo, rules, responsive play, and accessible grid controls.

## How we built it

The shared TypeScript rules engine deterministically generates the board and
scores routes. A second exhaustive search computes the strongest route for the
same board so scoring is fair and players can see how close they came.

The Reddit app uses Devvit web architecture: React 19 renders the inline and
expanded experiences, Hono handles API routes, and Devvit Redis stores daily
claims, scores, leaderboards, and streak state. Jira-independent unit tests cover
determinism, legal-route enforcement, scoring, and sharing.

The visual system uses an original botanical palette, responsive CSS, and inline
SVG artwork. No external API, model, tracker, or database is required.

## How judges can try it

1. Install `signal-garden` into a test subreddit while signed in as a moderator.
2. Use the moderator menu action **Create a new post**.
3. Open the post and select **Open today's garden**.
4. Draw a legal route from the redbud in the lower-left to the beacon in the
   upper-right.
5. Submit the route once and inspect the score, rank, streak, and share text.

## Verification

```bash
npm run test:types
npm run test:unit
npm run lint
npm run build
```

The current build passes all four commands, and the full route was exercised in
desktop and mobile browser viewports. A reproducible demo video and screenshots
are under `docs/evidence/`.

## Links

- Source: https://github.com/kylosonic/signal-garden
- Demo video: `docs/evidence/signal-garden-demo.mp4`
- Desktop board: `docs/evidence/signal-garden-board.png`
- Perfect result: `docs/evidence/signal-garden-result.png`
- Inline feed card: `docs/evidence/signal-garden-splash.png`

## Built with

Reddit Developer Platform, Devvit, React 19, TypeScript, Vite, Hono, Devvit
Redis, CSS, and SVG.
