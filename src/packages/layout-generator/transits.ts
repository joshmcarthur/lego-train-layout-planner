import {
  getTransformedGeometry,
  oppositeHeading,
  type Heading,
  type PieceCatalogue,
} from '@track-layout/piece-catalogue';

/** How a train enters and leaves a piece while a route is being laid. */
export type Move =
  | 'straight'
  | 'crossing'
  | 'curve-left'
  | 'curve-right'
  | 'switch-left-facing'
  | 'switch-right-facing'
  | 'switch-left-trailing'
  | 'switch-right-trailing';

export interface Transit {
  pieceId: string;
  rotation: Heading;
  /** Piece anchor relative to the entry port. */
  anchorX: number;
  anchorY: number;
  /** Exit port relative to the entry port. */
  exitX: number;
  exitY: number;
  exitHeading: Heading;
  /** Switch branch port relative to the entry port, and the direction it points. */
  branchX: number;
  branchY: number;
  branchHeading: Heading;
  /** Footprint cells as x,y pairs relative to the rounded anchor. */
  cells: Int16Array;
}

const MOVES: Record<Move, { key: string; entry: string; exit: string }> = {
  straight: { key: 'straight-16', entry: 'a', exit: 'b' },
  crossing: { key: 'crossing-16', entry: 'a', exit: 'c' },
  // Laid a→b the standard curve turns clockwise, which is right on screen.
  'curve-right': { key: 'curve-r40', entry: 'a', exit: 'b' },
  'curve-left': { key: 'curve-r40', entry: 'b', exit: 'a' },
  'switch-left-facing': { key: 'switch-left', entry: 'a', exit: 'b' },
  'switch-right-facing': { key: 'switch-right', entry: 'a', exit: 'b' },
  'switch-left-trailing': { key: 'switch-left', entry: 'b', exit: 'a' },
  'switch-right-trailing': { key: 'switch-right', entry: 'b', exit: 'a' },
};

export type TransitTable = Record<Move, Transit[]>;

function buildTransits(move: Move, catalogue: PieceCatalogue): Transit[] {
  const { key, entry, exit } = MOVES[move];
  const piece = catalogue.getByInventoryKey(key);
  if (!piece) {
    return [];
  }

  const byHeading: Transit[] = [];
  for (const rotation of piece.allowedRotations) {
    const geometry = getTransformedGeometry(piece, rotation);
    const entryPort = geometry.ports.find((port) => port.id === entry)!;
    const exitPort = geometry.ports.find((port) => port.id === exit)!;
    // Only read for switches.
    const branchPort = geometry.ports.find((port) => port.id === 'c') ?? exitPort;

    byHeading[oppositeHeading(entryPort.facing)] = {
      pieceId: piece.id,
      rotation,
      anchorX: -entryPort.position.x,
      anchorY: -entryPort.position.y,
      exitX: exitPort.position.x - entryPort.position.x,
      exitY: exitPort.position.y - entryPort.position.y,
      exitHeading: exitPort.facing,
      branchX: branchPort.position.x - entryPort.position.x,
      branchY: branchPort.position.y - entryPort.position.y,
      branchHeading: branchPort.facing,
      cells: Int16Array.from(geometry.occupancy.flatMap((cell) => [cell.x, cell.y])),
    };
  }
  return byHeading;
}

export function buildTransitTable(catalogue: PieceCatalogue): TransitTable {
  const table = {} as TransitTable;
  for (const move of Object.keys(MOVES) as Move[]) {
    table[move] = buildTransits(move, catalogue);
  }
  return table;
}
