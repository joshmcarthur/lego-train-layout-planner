import type { Point } from './types.ts';

const R = 40;
const ARC_DEGREES = 22.5;

function curveArcPoints(
  centre: Point,
  radius: number,
  startAngle: number,
  sweepRadians: number,
  segments: number,
): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = startAngle + sweepRadians * t;
    points.push({
      x: centre.x + radius * Math.cos(angle),
      y: centre.y + radius * Math.sin(angle),
    });
  }
  return points;
}

/** Outer R44 / inner R36 arc footprint for R40 centreline curve (centre south of entry). */
export function buildCurveOutline(): Point[] {
  const centre = { x: 0, y: R };
  const startAngle = Math.atan2(-R, 0);
  const sweep = (ARC_DEGREES * Math.PI) / 180;
  const segments = 8;

  const outer = curveArcPoints(centre, R + 4, startAngle, sweep, segments);
  const inner = curveArcPoints(centre, R - 4, startAngle + sweep, -sweep, segments);
  return [...outer, ...inner];
}

/** Switch footprint: the 8-wide straight plus the S-bend branch on one side. */
export function buildSwitchOutline(branchToSouth: boolean): Point[] {
  const ySign = branchToSouth ? 1 : -1;
  return [
    { x: 0, y: -4 },
    { x: 32, y: -4 },
    { x: 32, y: 4 },
    { x: 34.22, y: 9.26 },
    { x: 31.16, y: 16.65 },
    { x: 21.6, y: 11.2 },
    { x: 11.4, y: 5.85 },
    { x: 0, y: 4 },
  ].map(({ x, y }) => ({ x, y: y * ySign }));
}

export const CURVE_EXIT_X = R * Math.sin((ARC_DEGREES * Math.PI) / 180);
export const CURVE_EXIT_Y = R - R * Math.cos((ARC_DEGREES * Math.PI) / 180);

export const SWITCH_BRANCH_X = 32.6926;
export const SWITCH_BRANCH_Y = 12.95515;
