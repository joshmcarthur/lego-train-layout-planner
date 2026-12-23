import { getWorldPorts, type Layout } from '@track-layout/connection-engine';
import {
  rotateHeading,
  rotatePoint,
  type Heading,
  type PieceCatalogue,
} from '@track-layout/piece-catalogue';

const MIRRORED_PIECES: Record<string, string> = {
  'switch-left': 'switch-right',
  'switch-right': 'switch-left',
};

interface HashPort {
  x: number;
  y: number;
  facing: Heading;
}

function formatStuds(value: number): string {
  return (Math.round(value * 10) / 10 + 0).toFixed(1);
}

/**
 * Identity of the physical track, equal for layouts that differ only by
 * position, rotation, mirroring, piece order or which end a piece was laid from.
 */
export function canonicalHash(layout: Layout, catalogue: PieceCatalogue): string {
  const pieces = layout.placements.map((placement) => ({
    pieceId: placement.pieceId,
    ports: getWorldPorts(placement, catalogue).map(
      (port): HashPort => ({ ...port.position, facing: port.facing }),
    ),
  }));

  let best: string | null = null;

  for (const mirror of [false, true]) {
    for (let rotation = 0; rotation < 16; rotation++) {
      let minX = Infinity;
      let minY = Infinity;

      const transformed = pieces.map(({ pieceId, ports }) => ({
        pieceId: mirror ? (MIRRORED_PIECES[pieceId] ?? pieceId) : pieceId,
        ports: ports.map((port): HashPort => {
          const flipped = mirror ? { x: port.x, y: -port.y } : port;
          const facing = mirror ? rotateHeading(0, -port.facing) : port.facing;
          const point = rotatePoint(flipped, rotation as Heading);
          minX = Math.min(minX, point.x);
          minY = Math.min(minY, point.y);
          return { ...point, facing: rotateHeading(facing, rotation) };
        }),
      }));

      const serialized = transformed
        .map(({ pieceId, ports }) => {
          const parts = ports.map(
            (port) => `${formatStuds(port.x - minX)},${formatStuds(port.y - minY)},${port.facing}`,
          );
          return `${pieceId}@${parts.sort().join(';')}`;
        })
        .sort()
        .join('|');

      if (best === null || serialized < best) {
        best = serialized;
      }
    }
  }

  return best ?? '';
}

export function isDuplicate(
  layout: Layout,
  seen: Set<string>,
  catalogue: PieceCatalogue,
): boolean {
  const hash = canonicalHash(layout, catalogue);
  if (seen.has(hash)) {
    return true;
  }
  seen.add(hash);
  return false;
}
