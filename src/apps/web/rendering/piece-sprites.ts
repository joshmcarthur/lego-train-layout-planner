import {
  buildCurveOutline,
  buildSwitchOutline,
  CROSSING_16,
  SWITCH_BRANCH_X,
  SWITCH_BRANCH_Y,
} from '@track-layout/piece-catalogue';

export interface PieceSprite {
  /** Centreline path for rails */
  railPath: string;
  /** Footprint outline for collision preview */
  footprintPath: string;
  /** Sleeper tick positions along the centreline */
  sleepers: Array<{ x: number; y: number; angle: number }>;
}

function pointsToPath(points: Array<{ x: number; y: number }>, close = true): string {
  if (points.length === 0) {
    return '';
  }
  const [first, ...rest] = points;
  const segments = rest.map((p) => `L ${p.x} ${p.y}`).join(' ');
  return `M ${first!.x} ${first!.y} ${segments}${close ? ' Z' : ''}`;
}

function straightSleepers(length: number): PieceSprite['sleepers'] {
  const sleepers: PieceSprite['sleepers'] = [];
  for (let x = 2; x < length; x += 4) {
    sleepers.push({ x, y: 0, angle: 90 });
  }
  return sleepers;
}

function straightSprite(length: number): PieceSprite {
  return {
    railPath: `M 0 0 L ${length} 0`,
    footprintPath: pointsToPath([
      { x: 0, y: -4 },
      { x: length, y: -4 },
      { x: length, y: 4 },
      { x: 0, y: 4 },
    ]),
    sleepers: straightSleepers(length),
  };
}

function curveSprite(radius: number): PieceSprite {
  const pointAt = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return { x: radius * Math.sin(radians), y: radius - radius * Math.cos(radians) };
  };
  const end = pointAt(22.5);
  const count = Math.round(radius / 10);
  return {
    railPath: `M 0 0 A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`,
    footprintPath: pointsToPath(buildCurveOutline(radius)),
    sleepers: Array.from({ length: count }, (_, index) => {
      const degrees = ((index + 0.5) * 22.5) / count;
      return { ...pointAt(degrees), angle: 90 + degrees };
    }),
  };
}

const CROSSING_SPRITE: PieceSprite = {
  railPath: 'M 0 0 L 16 0 M 8 -8 L 8 8',
  footprintPath: pointsToPath(CROSSING_16.outline),
  sleepers: [
    { x: 2, y: 0, angle: 90 },
    { x: 14, y: 0, angle: 90 },
    { x: 8, y: -6, angle: 0 },
    { x: 8, y: 6, angle: 0 },
  ],
};

function switchSprite(branchY: number): PieceSprite {
  const side = Math.sign(branchY);
  // S-bend on the 24–32–40 triangle: out at R40 to (24, 8), then back.
  const branchPath = `M 0 0 A 40 40 0 0 ${side > 0 ? 1 : 0} 24 ${8 * side} A 40 40 0 0 ${side > 0 ? 0 : 1} ${SWITCH_BRANCH_X} ${branchY}`;
  return {
    railPath: `M 0 0 L 32 0 ${branchPath}`,
    footprintPath: pointsToPath(buildSwitchOutline(branchY > 0)),
    sleepers: [
      ...straightSleepers(32),
      { x: 24, y: 8 * side, angle: 90 + 36.87 * side },
      { x: 30, y: 11.6 * side, angle: 90 + 26 * side },
    ],
  };
}

const SPRITES: Record<string, PieceSprite> = {
  'straight-16': straightSprite(16),
  'straight-8': straightSprite(8),
  'straight-4': straightSprite(4),
  'curve-r40': curveSprite(40),
  'curve-r56': curveSprite(56),
  'crossing-16': CROSSING_SPRITE,
  'switch-left': switchSprite(-SWITCH_BRANCH_Y),
  'switch-right': switchSprite(SWITCH_BRANCH_Y),
};

export function getPieceSprite(pieceId: string): PieceSprite | null {
  return SPRITES[pieceId] ?? null;
}
