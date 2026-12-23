import { nothing, svg } from 'lit';

const MAJOR_INTERVAL = 16;
/** Far beyond any layout that can be saved. */
const GRID_EXTENT = 8192;

const minorPath = Array.from(
  { length: MAJOR_INTERVAL - 1 },
  (_, index) => `M ${index + 1} 0 V ${MAJOR_INTERVAL} M 0 ${index + 1} H ${MAJOR_INTERVAL}`,
).join(' ');

/** One repeating tile, so the grid costs the same at any size. */
export const GRID = svg`
  <defs>
    <pattern
      id="stud-grid"
      width=${MAJOR_INTERVAL}
      height=${MAJOR_INTERVAL}
      patternUnits="userSpaceOnUse"
    >
      <path class="grid-minor" d=${minorPath} />
      <path class="grid-major" d=${`M 0 0 H ${MAJOR_INTERVAL} M 0 0 V ${MAJOR_INTERVAL}`} />
    </pattern>
  </defs>
  <rect
    x=${-GRID_EXTENT}
    y=${-GRID_EXTENT}
    width=${2 * GRID_EXTENT}
    height=${2 * GRID_EXTENT}
    fill="url(#stud-grid)"
  />
`;

export interface OpenEndMarker {
  x: number;
  y: number;
}

export function renderValidationOverlay(
  openEnds: OpenEndMarker[],
  tooltipMessage: string,
  tooltipX: number,
  tooltipY: number,
) {
  return svg`
    ${openEnds.map((marker) => svg`<circle class="open-end" cx=${marker.x} cy=${marker.y} r=${0.6} />`)}
    ${tooltipMessage
      ? svg`
          <g class="tooltip" transform="translate(${tooltipX} ${tooltipY})">
            <rect
              class="tooltip-bg"
              x="-1"
              y="-4"
              width=${tooltipMessage.length * 1.4 + 2}
              height="5"
            />
            <text class="tooltip-text" x="0" y="-1">${tooltipMessage}</text>
          </g>
        `
      : nothing}
  `;
}
