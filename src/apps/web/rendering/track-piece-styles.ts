import { css } from 'lit';

/** Styles for the markup produced by renderTrackPiece. */
export const trackPieceStyles = css`
  .footprint {
    fill: rgba(74, 74, 74, 0.12);
    stroke: none;
  }

  .footprint.ghost {
    fill: rgba(46, 125, 50, 0.15);
  }

  .footprint.invalid {
    fill: rgba(198, 40, 40, 0.12);
  }

  .rail {
    fill: none;
    stroke: var(--color-rail, #4a4a4a);
    stroke-width: 1.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .rail.ghost {
    stroke: var(--color-valid, #2e7d32);
    opacity: 0.7;
  }

  .rail.invalid {
    stroke: var(--color-invalid, #c62828);
  }

  .sleeper {
    stroke: var(--color-rail, #4a4a4a);
    stroke-width: 0.6;
    opacity: 0.5;
  }

  .selection-ring {
    fill: none;
    stroke: #1565c0;
    stroke-width: 0.3;
    stroke-dasharray: 1 0.5;
  }

  .invalid-ring {
    fill: none;
    stroke: var(--color-invalid, #c62828);
    stroke-width: 0.4;
  }
`;
