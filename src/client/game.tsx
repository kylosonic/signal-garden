import './index.css';

import { StrictMode, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import { useSignalGarden } from './hooks/useSignalGarden';
import {
  DEW_BONUS,
  GRID_COLUMNS,
  GRID_ROWS,
  formatShare,
  isCompletePath,
  isLegalStep,
  samePoint,
  scorePath,
  toCellIndex,
} from '../shared/game';
import type { Point, SignalPuzzle } from '../shared/game';

function useCountdown(): string {
  const [text, setText] = useState('');
  useEffect(() => {
    const update = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setUTCHours(24, 0, 0, 0);
      const remaining = tomorrow.getTime() - now.getTime();
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      setText(`${hours}h ${String(minutes).padStart(2, '0')}m`);
    };
    update();
    const interval = window.setInterval(update, 30000);
    return () => window.clearInterval(interval);
  }, []);
  return text;
}

function LeafMark() {
  return (
    <svg className="leaf-mark" viewBox="0 0 44 44" aria-hidden="true">
      <path d="M8 35C8 18 19 7 37 7c0 18-11 29-29 28Z" />
      <path className="leaf-vein" d="M9 35c7-9 13-14 25-23M17 27l-1-8M24 21l8 1" />
    </svg>
  );
}

function GardenBoard({
  puzzle,
  path,
  submitted,
  onSelect,
}: {
  puzzle: SignalPuzzle;
  path: Point[];
  submitted: boolean;
  onSelect: (point: Point) => void;
}) {
  const current = path.at(-1);
  const complete = isCompletePath(path);
  const dew = new Set(puzzle.dew);

  return (
    <div className="board-wrap">
      <div className="axis-labels" aria-hidden="true">
        <span>canopy</span>
        <span>roots</span>
      </div>
      <div
        className="garden-board"
        role="grid"
        aria-label="5 by 6 signal garden"
        aria-rowcount={GRID_ROWS}
        aria-colcount={GRID_COLUMNS}
      >
        {Array.from({ length: GRID_ROWS * GRID_COLUMNS }, (_, index) => {
          const point = {
            col: index % GRID_COLUMNS,
            row: Math.floor(index / GRID_COLUMNS),
          };
          const onPath = path.some((step) => samePoint(step, point));
          const stepIndex = path.findIndex((step) => samePoint(step, point));
          const legal = !submitted && !complete && isLegalStep(path, point);
          const isCurrent = current ? samePoint(current, point) : false;
          const isStart = samePoint(point, puzzle.start);
          const isGoal = samePoint(point, puzzle.goal);
          const hasDew = dew.has(index);
          const classNames = [
            'garden-cell',
            onPath ? 'is-path' : '',
            legal ? 'is-legal' : '',
            isCurrent ? 'is-current' : '',
            isStart ? 'is-start' : '',
            isGoal ? 'is-goal' : '',
            hasDew ? 'has-dew' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={index}
              className={classNames}
              type="button"
              role="gridcell"
              aria-rowindex={point.row + 1}
              aria-colindex={point.col + 1}
              aria-label={`${puzzle.energy[index]} energy${
                hasDew ? ', dew blossom' : ''
              }${onPath ? `, route step ${stepIndex + 1}` : ''}${
                legal ? ', available next' : ''
              }`}
              aria-pressed={onPath}
              disabled={!legal}
              onClick={() => onSelect(point)}
            >
              {hasDew && (
                <span className="dew" aria-hidden="true">
                  ✦
                </span>
              )}
              <span className="cell-energy">{puzzle.energy[index]}</span>
              {isStart && <span className="cell-marker root-marker">ROOT</span>}
              {isGoal && (
                <span className="cell-marker beacon-marker">BEACON</span>
              )}
              {onPath && (
                <span className="route-order" aria-hidden="true">
                  {stepIndex + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RouteSummary({ puzzle, path }: { puzzle: SignalPuzzle; path: Point[] }) {
  const complete = isCompletePath(path);
  const preview = complete ? scorePath(puzzle, path) : undefined;
  const currentEnergy = path.reduce((total, point) => {
    const cell = toCellIndex(point);
    return (
      total +
      (puzzle.energy[cell] ?? 0) +
      (puzzle.dew.includes(cell) ? DEW_BONUS : 0)
    );
  }, 0);

  return (
    <div className="route-summary">
      <div>
        <span className="summary-label">route</span>
        <strong>{path.length - 1}/9 steps</strong>
      </div>
      <div>
        <span className="summary-label">energy</span>
        <strong>{preview?.score ?? currentEnergy}</strong>
      </div>
      <div>
        <span className="summary-label">dew</span>
        <strong>
          {preview?.dewCollected ??
            path.filter((point) => puzzle.dew.includes(toCellIndex(point))).length}
          /3
        </strong>
      </div>
    </div>
  );
}

function ResultCard({
  puzzle,
  path,
  result,
  rank,
  playerCount,
  streak,
  username,
}: {
  puzzle: SignalPuzzle;
  path: Point[];
  result: ReturnType<typeof scorePath>;
  rank: number;
  playerCount: number;
  streak: number;
  username: string;
}) {
  const [copied, setCopied] = useState(false);
  const perfect = result.score >= puzzle.optimalScore;
  const percentile = Math.max(
    1,
    Math.round((rank / Math.max(1, playerCount)) * 100)
  );
  const shareText = formatShare(puzzle, result, username);

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="result-card" aria-labelledby="result-title">
      <p className="result-eyebrow">
        {perfect ? 'perfect signal' : 'route planted'}
      </p>
      <h2 id="result-title">{result.score} points</h2>
      <p className="result-copy">
        {perfect
          ? `You found the strongest path through day ${puzzle.dayNumber}.`
          : `The garden's strongest path was worth ${puzzle.optimalScore} points. Today's route is planted—come back tomorrow.`}
      </p>
      <div className="result-stats">
        <span>
          <strong>#{rank}</strong>
          <small>of {playerCount}</small>
        </span>
        <span>
          <strong>{result.dewCollected}/3</strong>
          <small>dew</small>
        </span>
        <span>
          <strong>{streak}</strong>
          <small>day streak</small>
        </span>
      </div>
      <p className="percentile">Top {percentile}% of today’s gardeners.</p>
      <div className="result-route" aria-label="Submitted route">
        {path.map((point, index) => (
          <span key={index} style={{ '--index': index } as CSSProperties}>
            {puzzle.energy[toCellIndex(point)]}
          </span>
        ))}
      </div>
      <div className="result-actions">
        <button type="button" className="secondary-button" onClick={copyResult}>
          {copied ? 'Copied' : 'Copy result'}
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() =>
            navigateTo('https://www.reddit.com/r/GamesOnReddit/')
          }
        >
          More games
        </button>
      </div>
      <textarea
        className="share-output"
        readOnly
        value={shareText}
        aria-label="Shareable result"
      />
    </section>
  );
}

export const App = () => {
  const {
    loading,
    username,
    puzzle,
    submitted,
    personalBest,
    leaderboard,
    playerCount,
    error,
    submit,
    clearError,
  } = useSignalGarden();
  const [path, setPath] = useState<Point[]>([puzzle.start]);
  const [showRules, setShowRules] = useState(false);
  const countdown = useCountdown();
  const complete = isCompletePath(path);
  const isLocked = Boolean(submitted || personalBest);

  const dewCount = useMemo(
    () => path.filter((point) => puzzle.dew.includes(toCellIndex(point))).length,
    [path, puzzle.dew]
  );

  const selectCell = (point: Point) => {
    if (isLocked || complete || !isLegalStep(path, point)) return;
    setPath((current) => [...current, point]);
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <LeafMark />
        <span>Growing today’s garden…</span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="game-header">
        <button
          type="button"
          className="brand-button"
          onClick={() => setShowRules(true)}
          aria-label="Open game rules"
        >
          <LeafMark />
          <span className="brand-copy">
            <strong>Signal Garden</strong>
            <small>a daily route puzzle</small>
          </span>
        </button>
        <div className="header-meta">
          <span>day {puzzle.dayNumber}</span>
          <span className="header-dot" aria-hidden="true">
            ·
          </span>
          <span>new in {countdown}</span>
        </div>
      </header>

      <main>
        <section className="hero-copy">
          <p className="hero-kicker">the garden grows once a day</p>
          <h1>
            Find the signal.
            <br />
            Leave the strongest path.
          </h1>
          <p>
            Travel from root to beacon using only north and east moves. Collect
            energy, gather three dew blossoms, and plant the highest-scoring
            route.
          </p>
        </section>

        <div className="game-layout">
          <section className="board-panel" aria-label="Today’s Signal Garden">
            <div className="panel-heading">
              <div>
                <span className="panel-label">today’s canopy</span>
                <h2>Choose your next shoot</h2>
              </div>
              <button
                type="button"
                className="rules-button"
                onClick={() => setShowRules(true)}
              >
                How to play
              </button>
            </div>
            {personalBest && !submitted ? (
              <div className="locked-banner">
                <span>Today’s route is already planted.</span>
                <strong>{personalBest.score} points</strong>
              </div>
            ) : null}
            <GardenBoard
              puzzle={puzzle}
              path={path}
              submitted={isLocked}
              onSelect={selectCell}
            />
            <div className="board-footer">
              <RouteSummary puzzle={puzzle} path={path} />
              <div className="board-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setPath([puzzle.start])}
                  disabled={isLocked || path.length <= 1}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setPath((current) => current.slice(0, -1))}
                  disabled={isLocked || path.length <= 1}
                >
                  Undo
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void submit(path)}
                  disabled={!complete || isLocked}
                >
                  {complete
                    ? 'Plant today’s route'
                    : `${9 - (path.length - 1)} steps left`}
                </button>
              </div>
            </div>
            {error && (
              <div className="error-banner" role="alert">
                <span>{error}</span>
                <button type="button" onClick={clearError}>
                  Dismiss
                </button>
              </div>
            )}
          </section>

          <aside className="side-panel">
            {submitted ? (
              <ResultCard
                puzzle={puzzle}
                path={path}
                result={submitted.result}
                rank={submitted.rank}
                playerCount={submitted.playerCount}
                streak={submitted.streak}
                username={username}
              />
            ) : (
              <section className="strategy-card">
                <span className="panel-label">path notes</span>
                <h2>Every cell has a tradeoff.</h2>
                <p>
                  A high number is useful, but moving east early can cut off a
                  rich northern column. Look for dew before you commit.
                </p>
                <div className="legend-list">
                  <span>
                    <i className="legend-energy">7</i>collect the number
                  </span>
                  <span>
                    <i className="legend-dew">✦</i>add {DEW_BONUS} bonus points
                  </span>
                  <span>
                    <i className="legend-route" />
                    connected route
                  </span>
                </div>
                <p className="small-note">
                  One official route per day. Reset and undo are free before you
                  plant.
                </p>
              </section>
            )}

            <section className="leaderboard-card" aria-labelledby="leaderboard-title">
              <div className="panel-heading compact">
                <div>
                  <span className="panel-label">community canopy</span>
                  <h2 id="leaderboard-title">Today’s gardeners</h2>
                </div>
                <span>{playerCount || submitted?.playerCount || 128}</span>
              </div>
              <ol className="leaderboard-list">
                {leaderboard.map((entry) => (
                  <li
                    key={`${entry.rank}-${entry.username}`}
                    className={entry.isCurrentUser ? 'is-you' : ''}
                  >
                    <span>{String(entry.rank).padStart(2, '0')}</span>
                    <strong>{entry.isCurrentUser ? 'you' : entry.username}</strong>
                    <b>{entry.score}</b>
                  </li>
                ))}
                {leaderboard.length === 0 && (
                  <li className="empty-row">
                    <span>01</span>
                    <strong>Waiting for the first route</strong>
                    <b>—</b>
                  </li>
                )}
              </ol>
            </section>

            <p className="route-whisper">
              Three dew blossoms are hidden in today’s garden
              {dewCount > 0 ? ` · ${dewCount} gathered` : ''}. The order matters.
            </p>
          </aside>
        </div>
      </main>

      <footer className="game-footer">
        <span>Signal Garden · a Reddit daily</span>
        <button type="button" onClick={() => setShowRules(true)}>
          Rules
        </button>
      </footer>

      {showRules && (
        <div className="modal-backdrop" onClick={() => setShowRules(false)}>
          <section
            className="rules-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rules-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowRules(false)}
              aria-label="Close rules"
            >
              ×
            </button>
            <span className="panel-label">how to play</span>
            <h2 id="rules-title">Grow one route. Beat your best.</h2>
            <ol>
              <li>
                Start at the root in the bottom-left. Reach the beacon in the
                top-right in exactly 9 moves.
              </li>
              <li>Move only north or east. You cannot revisit a cell.</li>
              <li>
                Collect each cell’s energy. Dew blossoms add {DEW_BONUS} bonus
                points.
              </li>
              <li>
                Plant one official route per day. Use reset and undo as much as
                you need first.
              </li>
            </ol>
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowRules(true)}
            >
              Start mapping
            </button>
          </section>
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
