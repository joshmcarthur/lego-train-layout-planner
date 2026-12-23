import {
  connectorsCompatible,
  oppositeHeading,
  pointsCoincide,
  type PieceCatalogue,
} from '@track-layout/piece-catalogue';

import { getAllWorldPorts, portNodeId } from './placement.ts';
import type { ConnectionEdge, Layout, ValidationIssue, WorldPort } from './types.ts';

/** Ports closer than this but outside connection tolerance are near-miss errors. */
export const NEAR_MISS_RADIUS = 1;

export interface AdjacencyResult {
  issues: ValidationIssue[];
  connectionEdges: ConnectionEdge[];
}

/**
 * Spatial hash with cells one near-miss radius wide, so every port within the
 * radius lies in the 3×3 block of cells around the query port.
 */
function cellIndex(value: number): number {
  return Math.floor(value / NEAR_MISS_RADIUS);
}

function bucketKey(cellX: number, cellY: number): number {
  return cellX * 0x200000 + cellY;
}

function portDistance(a: WorldPort, b: WorldPort): number {
  return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
}

export function portsConnect(a: WorldPort, b: WorldPort): boolean {
  return (
    a.instanceId !== b.instanceId &&
    pointsCoincide(a.position, b.position) &&
    a.facing === oppositeHeading(b.facing) &&
    connectorsCompatible(a.connector, b.connector)
  );
}

function buildSpatialIndex(ports: WorldPort[]): Map<number, WorldPort[]> {
  const index = new Map<number, WorldPort[]>();

  for (const port of ports) {
    const key = bucketKey(cellIndex(port.position.x), cellIndex(port.position.y));
    const bucket = index.get(key);
    if (bucket) {
      bucket.push(port);
    } else {
      index.set(key, [port]);
    }
  }

  return index;
}

function nearbyPorts(port: WorldPort, index: Map<number, WorldPort[]>): WorldPort[] {
  const cellX = cellIndex(port.position.x);
  const cellY = cellIndex(port.position.y);
  const nearby: WorldPort[] = [];

  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const candidate of index.get(bucketKey(cellX + dx, cellY + dy)) ?? []) {
        if (
          candidate.instanceId !== port.instanceId &&
          portDistance(port, candidate) < NEAR_MISS_RADIUS
        ) {
          nearby.push(candidate);
        }
      }
    }
  }

  return nearby;
}

function connectionEdgeKey(from: string, to: string): string {
  return from < to ? `${from}|${to}` : `${to}|${from}`;
}

export function classifyPorts(layout: Layout, catalogue: PieceCatalogue): AdjacencyResult {
  const ports = getAllWorldPorts(layout, catalogue);
  const index = buildSpatialIndex(ports);
  const issues: ValidationIssue[] = [];
  const connectionEdges: ConnectionEdge[] = [];
  const seenConnectionEdges = new Set<string>();
  const reportedIssues = new Set<string>();

  function reportIssue(issue: ValidationIssue): void {
    let key: string;
    switch (issue.code) {
      case 'OVERLAP':
        key = `OVERLAP:${issue.a}:${issue.b}`;
        break;
      case 'OPEN_END':
        key = `OPEN_END:${issue.instanceId}:${issue.portId}`;
        break;
      case 'UNKNOWN_PIECE':
        key = `UNKNOWN_PIECE:${issue.instanceId}:${issue.pieceId}`;
        break;
      case 'PORT_MISMATCH':
      case 'PORT_NEAR_MISS':
        key = `${issue.code}:${issue.instanceId}:${issue.portId}`;
        break;
      default: {
        const exhaustive: never = issue;
        throw new Error(`Unhandled issue: ${JSON.stringify(exhaustive)}`);
      }
    }

    if (!reportedIssues.has(key)) {
      reportedIssues.add(key);
      issues.push(issue);
    }
  }

  for (const port of ports) {
    const candidates = nearbyPorts(port, index);
    if (candidates.length === 0) {
      reportIssue({
        severity: 'info',
        code: 'OPEN_END',
        instanceId: port.instanceId,
        portId: port.portId,
      });
      continue;
    }

    const connecting = candidates.filter((other) => portsConnect(port, other));
    if (connecting.length > 0) {
      for (const other of connecting) {
        const from = portNodeId(port.instanceId, port.portId);
        const to = portNodeId(other.instanceId, other.portId);
        const edgeKey = connectionEdgeKey(from, to);
        if (!seenConnectionEdges.has(edgeKey)) {
          seenConnectionEdges.add(edgeKey);
          connectionEdges.push({ from, to });
        }
      }
      continue;
    }

    let hasMismatch = false;
    let hasNearMiss = false;

    for (const other of candidates) {
      if (pointsCoincide(port.position, other.position)) {
        hasMismatch = true;
        reportIssue({
          severity: 'error',
          code: 'PORT_MISMATCH',
          instanceId: port.instanceId,
          portId: port.portId,
        });
        reportIssue({
          severity: 'error',
          code: 'PORT_MISMATCH',
          instanceId: other.instanceId,
          portId: other.portId,
        });
        continue;
      }

      hasNearMiss = true;
      reportIssue({
        severity: 'error',
        code: 'PORT_NEAR_MISS',
        instanceId: port.instanceId,
        portId: port.portId,
      });
      reportIssue({
        severity: 'error',
        code: 'PORT_NEAR_MISS',
        instanceId: other.instanceId,
        portId: other.portId,
      });
    }

    if (!hasMismatch && !hasNearMiss) {
      reportIssue({
        severity: 'info',
        code: 'OPEN_END',
        instanceId: port.instanceId,
        portId: port.portId,
      });
    }
  }

  return { issues, connectionEdges };
}
