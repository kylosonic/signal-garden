import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

function LeafMark() {
  return (
    <svg className="leaf-mark" viewBox="0 0 44 44" aria-hidden="true">
      <path d="M8 35C8 18 19 7 37 7c0 18-11 29-29 28Z" />
      <path
        className="leaf-vein"
        d="M9 35c7-9 13-14 25-23M17 27l-1-8M24 21l8 1"
      />
    </svg>
  );
}

export const Splash = () => {
  const username = context?.username ?? 'gardener';

  return (
    <div className="splash-shell">
      <div className="splash-panel">
        <header className="splash-header">
          <LeafMark />
          <span className="brand-copy">
            <strong>Signal Garden</strong>
            <small>a Reddit daily</small>
          </span>
        </header>

        <div className="splash-copy">
          <p className="splash-kicker">A fresh route every day</p>
          <h1>Ten moves. One strongest path.</h1>
          <p>
            Guide the redbud to the beacon, collect dew blossoms, and compare
            routes with today’s gardeners.
          </p>
        </div>

        <div className="splash-map" aria-hidden="true">
          {[8, 6, 1, 1, 9, 7, 9, 6, 4, 1, 5, 8, 9, 4, 8].map(
            (energy, index) => (
              <span
                key={`${energy}-${index}`}
                className={
                  index === 0 || index === 11 || index === 12 ? 'is-path' : ''
                }
              >
                {energy}
                {index === 8 && <i>✦</i>}
              </span>
            )
          )}
        </div>

        <button
          className="splash-cta"
          type="button"
          onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}
        >
          Open today’s garden
          <span aria-hidden="true">→</span>
        </button>

        <p className="splash-note">
          Ready, u/{username}? Your route is waiting.
        </p>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
