import { buildCurveOutline } from '../geometry.ts';
import { ALL_HEADINGS, type PieceDefinition } from '../types.ts';

// Compatible pieces not made by Lego (apart from the 9V-era crossing).
// Measurements checked against BlueBrick: docs/research/track-data-sources.md.

function shortStraight(length: number, name: string): PieceDefinition {
  return {
    id: `straight-${length}`,
    name,
    category: 'straight',
    inventoryKey: `straight-${length}`,
    extra: true,
    outline: [
      { x: 0, y: -4 },
      { x: length, y: -4 },
      { x: length, y: 4 },
      { x: 0, y: 4 },
    ],
    ports: [
      { id: 'a', localPosition: { x: 0, y: 0 }, facing: 8, connector: 'rail' },
      { id: 'b', localPosition: { x: length, y: 0 }, facing: 0, connector: 'rail' },
    ],
    allowedRotations: [...ALL_HEADINGS],
  };
}

export const STRAIGHT_8 = shortStraight(8, 'Half Straight 8');
export const STRAIGHT_4 = shortStraight(4, 'Quarter Straight 4');

const TURN = Math.PI / 8;

export const CURVE_R56: PieceDefinition = {
  id: 'curve-r56',
  name: 'Wide Curve R56 22.5°',
  category: 'curve',
  inventoryKey: 'curve-r56',
  extra: true,
  outline: buildCurveOutline(56),
  ports: [
    { id: 'a', localPosition: { x: 0, y: 0 }, facing: 8, connector: 'rail' },
    {
      id: 'b',
      localPosition: { x: 56 * Math.sin(TURN), y: 56 - 56 * Math.cos(TURN) },
      facing: 1,
      connector: 'rail',
    },
  ],
  allowedRotations: [...ALL_HEADINGS],
  curveDelta: 1,
};

/** Ports run round the piece, so opposite ones are a–c and b–d (ADR 005). */
export const CROSSING_16: PieceDefinition = {
  id: 'crossing-16',
  name: 'Crossing 90°',
  category: 'crossing',
  inventoryKey: 'crossing-16',
  extra: true,
  outline: [
    { x: 0, y: -4 },
    { x: 4, y: -4 },
    { x: 4, y: -8 },
    { x: 12, y: -8 },
    { x: 12, y: -4 },
    { x: 16, y: -4 },
    { x: 16, y: 4 },
    { x: 12, y: 4 },
    { x: 12, y: 8 },
    { x: 4, y: 8 },
    { x: 4, y: 4 },
    { x: 0, y: 4 },
  ],
  ports: [
    { id: 'a', localPosition: { x: 0, y: 0 }, facing: 8, connector: 'rail' },
    { id: 'b', localPosition: { x: 8, y: -8 }, facing: 12, connector: 'rail' },
    { id: 'c', localPosition: { x: 16, y: 0 }, facing: 0, connector: 'rail' },
    { id: 'd', localPosition: { x: 8, y: 8 }, facing: 4, connector: 'rail' },
  ],
  allowedRotations: [...ALL_HEADINGS],
};
