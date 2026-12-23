import type { Placement } from '@track-layout/connection-engine';
import { rotateHeading, type Heading } from '@track-layout/piece-catalogue';

import type { PassingLoop, Spur, TrackPlan } from './plan.ts';
import type { Move, Transit, TransitTable } from './transits.ts';

interface Cursor {
  x: number;
  y: number;
  heading: Heading;
  /** Index of the piece whose open port the cursor sits on, or −1. */
  piece: number;
}

interface LaidPiece {
  transit: Transit;
  x: number;
  y: number;
  links: number[];
}

export interface LaidTrack {
  pieces: LaidPiece[];
  /** Main-line joints, for measuring the shape. */
  outline: Array<{ x: number; y: number }>;
}

/** Turn a plan into positioned pieces and record which ones are joined. */
export function layTrack(
  plan: TrackPlan,
  transits: TransitTable,
  startHeading: Heading = 0,
): LaidTrack {
  const pieces: LaidPiece[] = [];
  const outline: LaidTrack['outline'] = [];

  const link = (a: number, b: number): void => {
    pieces[a]!.links.push(b);
    pieces[b]!.links.push(a);
  };

  const lay = (cursor: Cursor, move: Move): Transit => {
    const transit = transits[move][cursor.heading]!;
    const index = pieces.length;
    pieces.push({
      transit,
      x: cursor.x + transit.anchorX,
      y: cursor.y + transit.anchorY,
      links: [],
    });
    if (cursor.piece >= 0) {
      link(cursor.piece, index);
    }
    cursor.x += transit.exitX;
    cursor.y += transit.exitY;
    cursor.heading = transit.exitHeading;
    cursor.piece = index;
    return transit;
  };

  /** Lay a switch on the main line; returns a cursor leading out of its branch. */
  const laySwitch = (cursor: Cursor, move: Move): Cursor => {
    const { x, y } = cursor;
    const transit = lay(cursor, move);
    return {
      x: x + transit.branchX,
      y: y + transit.branchY,
      heading: transit.branchHeading,
      piece: cursor.piece,
    };
  };

  const layStraights = (cursor: Cursor, count: number): void => {
    for (let i = 0; i < count; i++) {
      lay(cursor, 'straight');
    }
  };

  const layPassingLoop = (cursor: Cursor, feature: PassingLoop): void => {
    const other = feature.side === 'left' ? 'right' : 'left';
    const back: Move = `curve-${other}`;

    const siding = laySwitch(cursor, `switch-${feature.side}-facing`);
    lay(siding, back);
    layStraights(siding, feature.length);
    lay(siding, back);

    layStraights(cursor, feature.length + 2);
    // Run backwards, the opposite-handed switch branches to the same side.
    laySwitch(cursor, `switch-${other}-trailing`);
    link(siding.piece, cursor.piece);
  };

  const laySpur = (cursor: Cursor, feature: Spur): void => {
    const branch = laySwitch(
      cursor,
      `switch-${feature.hand}-${feature.facing ? 'facing' : 'trailing'}`,
    );
    if (feature.parallel) {
      lay(branch, feature.hand === 'left' ? 'curve-right' : 'curve-left');
    }
    layStraights(branch, feature.length);
  };

  let crossing = -1;
  const layCrossing = (cursor: Cursor): void => {
    if (crossing < 0) {
      lay(cursor, 'crossing');
      crossing = cursor.piece;
      return;
    }
    // Second time over: the piece is already there, so just run across it.
    const { exitX, exitY } = transits.crossing[cursor.heading]!;
    link(cursor.piece, crossing);
    cursor.x += exitX;
    cursor.y += exitY;
    cursor.piece = crossing;
  };

  const main: Cursor = { x: 0, y: 0, heading: startHeading, piece: -1 };
  plan.slots.forEach((tokens, slot) => {
    for (const token of tokens) {
      if (token === 'straight') {
        lay(main, 'straight');
      } else if (token === 'crossing') {
        layCrossing(main);
      } else if (token.kind === 'passing') {
        layPassingLoop(main, token);
      } else {
        laySpur(main, token);
      }
      outline.push({ x: main.x, y: main.y });
    }
    const turn = plan.turns[slot];
    if (turn !== undefined) {
      lay(main, turn > 0 ? 'curve-right' : 'curve-left');
      outline.push({ x: main.x, y: main.y });
    }
  });

  if (plan.closed) {
    link(main.piece, 0);
  }

  return { pieces, outline };
}

/** Start heading that lays most of the straights east–west, square to the grid. */
export function levelHeading(track: LaidTrack): Heading {
  const counts = new Array<number>(8).fill(0);
  for (const { transit } of track.pieces) {
    if (transit.pieceId === 'straight-16') {
      counts[transit.rotation % 8]! += 1;
    }
  }
  return rotateHeading(0, -counts.indexOf(Math.max(...counts)));
}

const GRID_BITS = 11;
const GRID_MASK = (1 << GRID_BITS) - 1;

/**
 * Reusable occupancy grid. Coordinates wrap at 2048 studs, so a larger layout
 * can only be rejected needlessly, never accepted with an overlap.
 */
export class CollisionGrid {
  private readonly owners = new Int32Array(1 << (GRID_BITS * 2));
  private base = 1;

  /** Same rule as the connection engine: only joined pieces may share cells. */
  hasOverlap(pieces: LaidPiece[]): boolean {
    if (this.base > 0x7f000000) {
      this.owners.fill(0);
      this.base = 1;
    }
    const base = this.base;
    this.base += pieces.length;

    for (let index = 0; index < pieces.length; index++) {
      const { transit, x, y, links } = pieces[index]!;
      const offsetX = Math.round(x);
      const offsetY = Math.round(y);
      const { cells } = transit;
      for (let i = 0; i < cells.length; i += 2) {
        const key =
          (((cells[i + 1]! + offsetY) & GRID_MASK) << GRID_BITS) |
          ((cells[i]! + offsetX) & GRID_MASK);
        const owner = this.owners[key]! - base;
        if (owner < 0) {
          this.owners[key] = base + index;
        } else if (owner !== index && !links.includes(owner)) {
          return true;
        }
      }
    }
    return false;
  }
}

/** Placements shifted by whole studs so the layout starts near the origin. */
export function toPlacements(track: LaidTrack): Placement[] {
  let minX = Infinity;
  let minY = Infinity;
  for (const { transit, x, y } of track.pieces) {
    for (let i = 0; i < transit.cells.length; i += 2) {
      minX = Math.min(minX, Math.round(x) + transit.cells[i]!);
      minY = Math.min(minY, Math.round(y) + transit.cells[i + 1]!);
    }
  }
  return track.pieces.map(({ transit, x, y }, index) => ({
    instanceId: `gen-${index + 1}`,
    pieceId: transit.pieceId,
    x: x - minX,
    y: y - minY,
    rotation: transit.rotation,
  }));
}
