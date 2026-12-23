import { CURVE_R40 } from './curve-r40.ts';
import { STRAIGHT_16 } from './straight-16.ts';
import { SWITCH_LEFT } from './switch-left.ts';
import { SWITCH_RIGHT } from './switch-right.ts';
import { CROSSING_16, CURVE_R56, STRAIGHT_4, STRAIGHT_8 } from './third-party.ts';
import type { PieceDefinition } from '../types.ts';

export const ALL_PIECES: PieceDefinition[] = [
  STRAIGHT_16,
  CURVE_R40,
  SWITCH_LEFT,
  SWITCH_RIGHT,
  STRAIGHT_8,
  STRAIGHT_4,
  CURVE_R56,
  CROSSING_16,
];

export { CURVE_R40 } from './curve-r40.ts';
export { STRAIGHT_16 } from './straight-16.ts';
export { SWITCH_LEFT } from './switch-left.ts';
export { SWITCH_RIGHT } from './switch-right.ts';
