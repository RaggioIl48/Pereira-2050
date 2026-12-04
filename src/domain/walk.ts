import { Building, Road, Vec2 } from "./types";
import { GroundFn, TerrainHit } from "./terrain";
import { worldFootprint } from "./geometry/footprint";
import type { StreetSurface } from "./geometry/gradeProfile";
import type { SidewalkLayout } from "./geometry/streetSection";
import type { RoadSurface } from "./geometry/roadSurface";

const GRID_CELL_M = 50;
const BODY_RADIUS_M = 0.4;
const MAX_DECK_STEP_M = 8;

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

interface DeckSegment {
  roadId: string;
  a: Vec2;
  b: Vec2;
  deckA: number;
  deckB: number;
  reach: number;
}

export interface WalkWorld {
  collides(x: number, z: number): boolean;
  /** Moves as far as possible toward `to`, sliding along walls instead of stopping dead. */
  step(from: Vec2, to: Vec2): Vec2;
  surfaceHeight(x: number, z: number, currentY: number): number;
  deckStart(near: Vec2, roadId: string): (Vec2 & { y: number; yaw: number }) | undefined;
  raycastDeck(origin: TerrainHit["point"], direction: TerrainHit["point"], limit: number): TerrainHit | null;
}

export function createWalkWorld(
  buildings: readonly Building[],
  roads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn,
  streets?: StreetSurface,
  sidewalks?: Pick<SidewalkLayout, "heightAt">,
  levelled?: Pick<RoadSurface, "heightAt">
): WalkWorld {
  const cells = new Map<string, Vec2[][]>();
  const keyOf = (col: number, row: number) => `${col}:${row}`;
  for (const building of buildings) {
    const polygon = worldFootprint(building);
    const xs = polygon.map((p) => p.x);
    const zs = polygon.map((p) => p.z);
    const minCol = Math.floor((Math.min(...xs) - BODY_RADIUS_M) / GRID_CELL_M);
    const maxCol = Math.floor((Math.max(...xs) + BODY_RADIUS_M) / GRID_CELL_M);
    const minRow = Math.floor((Math.min(...zs) - BODY_RADIUS_M) / GRID_CELL_M);
    const maxRow = Math.floor((Math.max(...zs) + BODY_RADIUS_M) / GRID_CELL_M);
    for (let col = minCol; col <= maxCol; col++) {
      for (let row = minRow; row <= maxRow; row++) {
        const key = keyOf(col, row);
        const cell = cells.get(key);
        if (cell) cell.push(polygon);
        else cells.set(key, [polygon]);
      }
    }
  }

  const segments: DeckSegment[] = [];
  for (const road of roads) {
    if (!road.bridge) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1];
      const b = road.nodes[i];
      segments.push({
        roadId: road.id,
        a: a.position,
        b: b.position,
        deckA: decks.get(a.id) ?? groundAt(a.position.x, a.position.z),
        deckB: decks.get(b.id) ?? groundAt(b.position.x, b.position.z),
        reach: road.width / 2 + 1,
      });
    }
  }

  const blocked = (x: number, z: number) => {
    const cell = cells.get(keyOf(Math.floor(x / GRID_CELL_M), Math.floor(z / GRID_CELL_M)));
    return cell !== undefined && cell.some((polygon) => pointInPolygon(x, z, polygon));
  };

  const collides = (x: number, z: number) =>
    blocked(x, z) ||
    blocked(x + BODY_RADIUS_M, z) ||
    blocked(x - BODY_RADIUS_M, z) ||
    blocked(x, z + BODY_RADIUS_M) ||
    blocked(x, z - BODY_RADIUS_M);

  return {
    collides,
    deckStart(near, roadId) {
      let best: ReturnType<WalkWorld["deckStart"]>;
      let distance = Infinity;
      for (const s of segments) {
        if (s.roadId !== roadId) continue;
        const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
        const lengthSq = dx * dx + dz * dz;
        if (!lengthSq) continue;
        const t = Math.max(0, Math.min(1, ((near.x - s.a.x) * dx + (near.z - s.a.z) * dz) / lengthSq));
        const x = s.a.x + dx * t, z = s.a.z + dz * t;
        const gap = Math.hypot(x - near.x, z - near.z);
        if (gap >= distance || collides(x, z)) continue;
        distance = gap;
        best = { x, z, y: s.deckA + (s.deckB - s.deckA) * t, yaw: Math.atan2(-dx, -dz) };
      }
      return best;
    },
    raycastDeck([ox, oy, oz], [vx, vy, vz], limit) {
      let hit: TerrainHit | null = null;
      for (const s of segments) {
        const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
        const lengthSq = dx * dx + dz * dz;
        if (!lengthSq) continue;
        const t0 = ((ox - s.a.x) * dx + (oz - s.a.z) * dz) / lengthSq;
        const dt = (vx * dx + vz * dz) / lengthSq;
        const rise = s.deckB - s.deckA;
        const normalSpeed = vy - rise * dt;
        if (normalSpeed >= -1e-8) continue;
        const distance = (s.deckA + rise * t0 - oy) / normalSpeed;
        const t = t0 + dt * distance;
        if (distance < 0 || distance > (hit?.distance ?? limit) || t < 0 || t > 1) continue;
        const x = ox + vx * distance, z = oz + vz * distance;
        if (Math.hypot(x - (s.a.x + dx * t), z - (s.a.z + dz * t)) > s.reach - 1) continue;
        hit = { distance, point: [x, s.deckA + rise * t, z] };
      }
      return hit;
    },
    step(from, to) {
      if (!collides(to.x, to.z)) return to;
      if (!collides(to.x, from.z)) return { x: to.x, z: from.z };
      if (!collides(from.x, to.z)) return { x: from.x, z: to.z };
      return from;
    },
    surfaceHeight(x, z, currentY) {
      // On a graded street the walker stands on its visible sidewalk or pavement, not on the terrain.
      // On any other street, its level carriageway and embankments (SPRINT-2).
      const ground = sidewalks?.heightAt(x, z) ?? streets?.heightAt(x, z, currentY)
        ?? levelled?.heightAt(x, z, currentY) ?? groundAt(x, z);
      const groundGap = Math.abs(ground - currentY);
      let best = ground;
      let bestGap = groundGap;
      for (const s of segments) {
        const dx = s.b.x - s.a.x;
        const dz = s.b.z - s.a.z;
        const lengthSq = dx * dx + dz * dz;
        if (lengthSq === 0) continue;
        const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / lengthSq));
        if (Math.hypot(x - (s.a.x + dx * t), z - (s.a.z + dz * t)) > s.reach) continue;
        const deck = s.deckA + (s.deckB - s.deckA) * t;
        const gap = Math.abs(deck - currentY);
        if (gap < bestGap && (gap <= 2.5 || (groundGap > 3.0 && gap <= MAX_DECK_STEP_M))) {
          best = deck;
          bestGap = gap;
        }
      }
      return best;
    },
  };
}
