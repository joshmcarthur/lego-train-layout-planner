import {
  buildCurveOutline,
  buildSwitchOutline,
  CURVE_EXIT_X,
  CURVE_EXIT_Y,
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

const STRAIGHT_SPRITE: PieceSprite = {
  railPath: 'M 0 0 L 16 0',
  footprintPath: pointsToPath([
    { x: 0, y: -4 },
    { x: 16, y: -4 },
    { x: 16, y: 4 },
    { x: 0, y: 4 },
  ]),
  sleepers: straightSleepers(16),
};

const CURVE_SPRITE: PieceSprite = {
  railPath: `M 0 0 A 40 40 0 0 1 ${CURVE_EXIT_X} ${CURVE_EXIT_Y}`,
  footprintPath: pointsToPath(buildCurveOutline()),
  sleepers: [2.8125, 8.4375, 14.0625, 19.6875].map((degrees) => {
    const radians = (degrees * Math.PI) / 180;
    return { x: 40 * Math.sin(radians), y: 40 - 40 * Math.cos(radians), angle: 90 + degrees };
  }),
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
  'straight-16': STRAIGHT_SPRITE,
  'curve-r40': CURVE_SPRITE,
  'switch-left': switchSprite(-SWITCH_BRANCH_Y),
  'switch-right': switchSprite(SWITCH_BRANCH_Y),
};

export function getPieceSprite(pieceId: string): PieceSprite | null {
  return SPRITES[pieceId] ?? null;
}
