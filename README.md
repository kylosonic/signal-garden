## Signal Garden

Signal Garden is a daily route puzzle built for Reddit's Game of the Day
hackathon. Each UTC day grows a new 5×6 board. Players guide a redbud from the
bottom-left corner to the beacon in the top-right, moving only east or north,
while collecting the highest-energy route and up to three dew bonuses.

![Signal Garden browser preview](docs/evidence/signal-garden-result.png)

The Devpost-ready project copy and judge walkthrough are in
[SUBMISSION.md](./SUBMISSION.md).

Every route takes exactly nine moves. The strongest possible route is computed
when the puzzle is generated, so the leaderboard compares players against the
same objective target. Each player gets one submitted route per day, while
streaks and personal bests encourage a return visit.

### Game rules

- Start at the redbud and finish at the beacon.
- Move only one cell east or one cell north at a time.
- Visit exactly 10 cells and never revisit a cell.
- Each energy tile adds its displayed value.
- Each dew tile adds an 8-point bonus.
- Submit once per day; perfect routes unlock a comment-ready share card.

### Architecture

- `src/shared/game.ts`: deterministic generation, legal-route validation,
  scoring, optimal-route solver, and share formatting.
- `src/server/routes/api.ts`: Hono endpoints backed by Devvit Redis for daily
  puzzle state, one submission per player, streaks, and leaderboards.
- `src/client/game.tsx`: React game board, keyboard-accessible controls,
  result card, rules, leaderboard, and local demo fallback.
- `src/client/index.css`: responsive botanical visual system.

### Local development

Requires Node.js 24 or newer.

```bash
npm install
npm run demo
```

Open `http://localhost:4180`. The browser uses the real puzzle generator and
submission scoring locally when the Devvit API is not available.

With the preview running, `npm run record:demo` uses Playwright to solve the
current board and writes a captioned demo video plus screenshots to
`docs/evidence/`.

### Verification

```bash
npm run test:types
npm run test:unit
npm run lint
npm run build
```

### Deploy to Reddit

```bash
npm run login
npm run deploy
```

After the app is uploaded, install `signal-garden` into a subreddit where you
are a moderator, use the moderator menu to create a game post, and play the
expanded view on Reddit so the Redis submission and leaderboard path is tested.
