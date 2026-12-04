import { Vector3 } from "three";
import type { Vec2 } from "../../../domain/types";
import { SeededRandom } from "../../../domain/random";
import { Frame, MeshBuilder, UP } from "./meshBuilder";

/**
 * Facade kit: an open-data footprint and a height become a building with real depth (TypeScript
 * port of `experiments/unity-catedral-urp/pipeline/buildings.py`).
 *
 * Three original families share one bay grid: republican (plastered, arched ground floor, balcony,
 * shutters, cornice, hipped tile roof), modern/tower (concrete, deep glazed bays, fins, balconies,
 * flat roof) and commercial (shopfronts, signs, awnings). Variation is seeded by the building ID,
 * so the same data always gives the same building and an edit regenerates it.
 */

export type FacadeKind = "republican" | "modern" | "tower" | "commercial" | "pavilion";

export const ARCHETYPE_KIND: Record<string, FacadeKind> = {
  republican_arcade: "republican",
  heritage_stone: "republican",
  bank_modernist: "modern",
  office_tower: "modern",
  civic_alcaldia: "modern",
  institutional_loteria: "modern",
  hotel_soratama: "tower",
  hotel_urban: "tower",
  highrise_carr8: "tower",
  commercial_gallery: "commercial",
  mall_bolivar_plaza: "commercial",
  podium_carr8: "commercial",
  plaza_pavilion: "pavilion",
};

const PLASTER = ["e9dfc8", "d9c7a3", "c98f5e", "b6c4c9", "e6e1d6", "d8b08c", "c9d2b8", "e2c9b9", "f0e9dc", "b9a58c", "d6a26a", "cfd6d9"];
const ACCENT = ["7a3b2a", "2f5d50", "274b6d", "8a6a2f", "5b2e2e", "3d4a2c"];
const CONCRETE = ["b8b4aa", "a9a69e", "c6c0b2", "9aa0a3", "d0cbc0", "bfb7a6"];
const AWNING = ["a8322d", "2e6b4f", "1f4e79", "d9a441", "6b3f7a", "c4622d"];
const GLASS = ["Glass_26333d", "Glass_2f4654", "Glass_3d5560", "Glass_26333d", "GlassLit_c9b27c"];
const PLINTH = "Stone_8f887b";

export { SeededRandom };

interface Style {
  kind: Exclude<FacadeKind, "pavilion">;
  wall: string;
  trim: string;
  frame: string;
  roof: string;
  wood: string;
  sign: string;
  bay: number;
  shutters: boolean;
  balconyFloor: number;
  fins: boolean;
  balconies: boolean;
  ground: number;
  upperFloors: number;
  floorHeight: number;
}

export function makeStyle(kind: Style["kind"], height: number, rng: SeededRandom): Style {
  let st: Style;
  if (kind === "republican") {
    st = {
      kind, wall: "Plaster_" + rng.pick(PLASTER), trim: "Stone_" + rng.pick(["ece6d8", "e3dccb", "f2eee4"]),
      wood: "Wood_" + rng.pick(ACCENT), frame: "Paint_" + rng.pick(["f1ece0", "3b3029", "e8e0cf"]),
      roof: "RoofTile_" + rng.pick(["b5653c", "a85a36", "c0704a"]), sign: "", bay: rng.uniform(2.7, 3.3),
      shutters: rng.next() < 0.55, balconyFloor: rng.next() < 0.7 ? 0 : -1, fins: false, balconies: false,
      ground: 3.9, upperFloors: 0, floorHeight: 3.3,
    };
  } else if (kind === "modern" || kind === "tower") {
    st = {
      kind, wall: "Concrete_" + rng.pick(CONCRETE), trim: "Concrete_" + rng.pick(["dad6cc", "c9c4b8", "e4dfd3"]),
      frame: "Metal_" + rng.pick(["3a3f44", "55595c", "2c2f33"]), roof: "Roof_86837c", wood: "", sign: "",
      bay: rng.uniform(3.2, 4.2), shutters: false, balconyFloor: -1, fins: rng.next() < 0.6,
      balconies: kind === "tower" && rng.next() < 0.8, ground: 4.4, upperFloors: 0, floorHeight: 3.1,
    };
  } else {
    st = {
      kind, wall: "Plaster_" + rng.pick(["e6e1d6", "d9d3c4", "cfd6d9", "e9dfc8", "c9c2b2"]), trim: "Concrete_d6d1c5",
      frame: "Metal_3a3f44", roof: "Roof_8d8982", wood: "", sign: "Paint_" + rng.pick(AWNING),
      bay: rng.uniform(3.6, 4.6), shutters: false, balconyFloor: -1, fins: false, balconies: false,
      ground: 4.2, upperFloors: 0, floorHeight: 3.2,
    };
  }
  const g = height < 7.5 ? Math.min(st.ground, height * 0.62) : st.ground;
  const upper = Math.max(0, Math.round((height - g) / st.floorHeight));
  st.ground = upper > 0 ? g : height;
  st.upperFloors = upper;
  st.floorHeight = upper ? (height - g) / upper : 0;
  return st;
}

// ---------------------------------------------------------------------------------------- cells

function frameBoxes(b: MeshBuilder, fr: Frame, a0: number, a1: number, c0: number, c1: number, material: string, w = 0.1, proj = 0.05): void {
  b.box(fr, a0 - w, a0, 0, proj, c0 - w, c1 + w, material, "ib");
  b.box(fr, a1, a1 + w, 0, proj, c0 - w, c1 + w, material, "ib");
  b.box(fr, a0, a1, 0, proj, c1, c1 + w, material, "ilr");
  b.box(fr, a0 - w - 0.06, a1 + w + 0.06, 0, proj + 0.1, c0 - 0.09, c0, material, "i");
}

function mullions(b: MeshBuilder, fr: Frame, a0: number, a1: number, c0: number, c1: number, depth: number, material: string, vertical = 1, horizontal?: number): void {
  const o1 = -depth + 0.05;
  for (let k = 1; k <= vertical; k++) {
    const u = a0 + ((a1 - a0) * k) / (vertical + 1);
    b.box(fr, u - 0.03, u + 0.03, -depth, o1, c0, c1, material, "itb");
  }
  if (horizontal !== undefined) b.box(fr, a0, a1, -depth, o1, horizontal - 0.03, horizontal + 0.03, material, "ilr");
}

function railing(b: MeshBuilder, fr: Frame, u0: number, u1: number, o1: number, h0: number, material: string, bars: boolean): void {
  const top = h0 + 1.0;
  b.box(fr, u0, u1, o1 - 0.05, o1, top - 0.05, top, material);
  b.box(fr, u0, u0 + 0.05, 0, o1, top - 0.05, top, material);
  b.box(fr, u1 - 0.05, u1, 0, o1, top - 0.05, top, material);
  if (!bars) return;
  const n = Math.max(2, Math.floor((u1 - u0) / 0.17));
  for (let k = 0; k <= n; k++) {
    const u = u0 + ((u1 - u0) * k) / n;
    b.box(fr, u - 0.012, u + 0.012, o1 - 0.037, o1 - 0.013, h0, top - 0.05, material, "tb");
  }
}

function awning(b: MeshBuilder, fr: Frame, u0: number, u1: number, h: number, material: string, reach = 1.25, drop = 0.55): void {
  const P = (u: number, o: number, hh: number) => fr.p(u, o, hh);
  const a = P(u0, 0.05, h);
  const bb = P(u1, 0.05, h);
  const c = P(u1, reach, h - drop);
  const d = P(u0, reach, h - drop);
  b.face([a, bb, c, d], material, UP);
  b.face([d, c, P(u1, reach, h - drop - 0.22), P(u0, reach, h - drop - 0.22)], material, fr.ey);
  b.face([a, d, P(u0, 0.05, h - drop)], material, fr.ex.clone().negate());
  b.face([bb, c, P(u1, 0.05, h - drop)], material, fr.ex);
}

function groundCell(b: MeshBuilder, fr: Frame, u0: number, u1: number, st: Style, detail: number, rng: SeededRandom): void {
  const g = st.ground;
  const wall = st.wall;
  const bw = u1 - u0;
  const cu = (u0 + u1) / 2;
  if (g < 2.6) {
    b.quad(fr, u0, u1, 0, g, wall);
    return;
  }
  if (st.kind === "republican") {
    const w = Math.min(bw - 0.9, 2.3);
    const spring = g - 0.75 - w / 2;
    const isDoor = rng.next() < 0.55;
    const back = isDoor ? st.wood : rng.pick(GLASS.slice(0, 3));
    if (spring > 1.7 && w > 1.0) {
      b.archWall(fr, u0, u1, 0, g, cu, w, spring, 0.38, wall, st.trim, back, 8);
      if (detail >= 2) {
        b.archBand(fr, cu, spring, w / 2, w / 2 + 0.16, 0, 0.05, st.trim, 8);
        b.box(fr, cu - w / 2 - 0.16, cu - w / 2, 0, 0.05, 0, spring, st.trim, "ib");
        b.box(fr, cu + w / 2, cu + w / 2 + 0.16, 0, 0.05, 0, spring, st.trim, "ib");
        b.box(fr, cu - w / 2, cu + w / 2, -0.38, -0.3, spring - 0.05, spring + 0.05, st.frame, "ilr");
        if (isDoor) {
          for (const [x0, x1] of [[cu - w / 2 + 0.12, cu - 0.06], [cu + 0.06, cu + w / 2 - 0.12]]) {
            b.box(fr, x0, x1, -0.38, -0.33, 0.25, spring * 0.5, st.wood, "i");
            b.box(fr, x0, x1, -0.38, -0.33, spring * 0.5 + 0.12, spring - 0.2, st.wood, "i");
          }
        } else {
          mullions(b, fr, cu - w / 2, cu + w / 2, 0, spring, 0.38, st.frame, 1);
        }
      }
      const half = Math.max(0.6, w / 2 + 0.16);
      b.box(fr, u0, cu - half, 0, 0.06, 0, 0.55, st.trim, "ib");
      b.box(fr, cu + half, u1, 0, 0.06, 0, 0.55, st.trim, "ib");
    } else {
      b.rectWall(fr, u0, u1, 0, g, cu - 0.6, cu + 0.6, 0, Math.min(2.5, g - 0.5), 0.3, wall, st.trim, back);
    }
  } else if (st.kind === "commercial") {
    const a0 = u0 + 0.28;
    const a1 = u1 - 0.28;
    const c0 = 0.4;
    const c1 = Math.min(g - 1.05, 3.1);
    b.rectWall(fr, u0, u1, 0, g, a0, a1, c0, c1, 0.32, wall, st.trim, rng.pick(GLASS));
    b.box(fr, a0 - 0.05, a1 + 0.05, 0, 0.12, c1 + 0.12, g - 0.3, "Paint_" + rng.pick([...AWNING, "efe9dc", "2b2f33", "e9dfc8"]), "i");
    if (detail >= 2) {
      mullions(b, fr, a0, a1, c0, c1, 0.32, st.frame, 2, c1 - 0.55);
      b.box(fr, a0 - 0.08, a1 + 0.08, 0, 0.1, 0, c0, "Stone_8f8a80", "ib");
    }
    if (rng.next() < 0.4) awning(b, fr, a0 - 0.1, a1 + 0.1, c1 + 0.1, "Awning_" + rng.pick(AWNING));
  } else {
    const a0 = u0 + 0.22;
    const a1 = u1 - 0.22;
    const c0 = 0.2;
    const c1 = g - 0.95;
    b.rectWall(fr, u0, u1, 0, g, a0, a1, c0, c1, 0.45, wall, st.trim, rng.pick(GLASS.slice(0, 4)));
    if (detail >= 2) mullions(b, fr, a0, a1, c0, c1, 0.45, st.frame, 2, c1 - 0.7);
    b.box(fr, u0 - 0.2, u0 + 0.2, 0, 0.18, 0, g, st.trim, "ib");
  }
}

function upperCell(b: MeshBuilder, fr: Frame, u0: number, u1: number, h0: number, floor: number, st: Style, detail: number, rng: SeededRandom): void {
  const h1 = h0 + st.floorHeight;
  const bw = u1 - u0;
  const cu = (u0 + u1) / 2;
  const wall = st.wall;
  const glass = rng.pick(GLASS);
  if (st.kind === "republican") {
    const w = Math.min(1.3, bw - 0.9);
    const balcony = st.balconyFloor === floor && detail >= 1 && bw > 2.2;
    const c0 = h0 + (balcony ? 0.14 : 0.75);
    const c1 = Math.min(h1 - 0.55, c0 + (balcony ? 2.35 : 1.75));
    const a0 = cu - w / 2;
    const a1 = cu + w / 2;
    b.rectWall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.24, wall, st.trim, glass);
    if (detail >= 2) {
      frameBoxes(b, fr, a0, a1, c0, c1, st.trim);
      mullions(b, fr, a0, a1, c0, c1, 0.24, st.frame, 1, c0 + (c1 - c0) * 0.68);
      b.box(fr, a0 - 0.22, a1 + 0.22, 0, 0.14, c1 + 0.16, c1 + 0.26, st.trim, "i");
      if (st.shutters && !balcony) {
        for (const [x0, x1] of [[a0 - 0.12 - w / 2, a0 - 0.12], [a1 + 0.12, a1 + 0.12 + w / 2]]) {
          b.box(fr, x0, x1, 0, 0.045, c0, c1, st.wood, "i");
        }
      }
    }
    if (balcony) {
      const s0 = a0 - 0.45;
      const s1 = a1 + 0.45;
      b.box(fr, s0, s1, 0, 0.85, h0 - 0.02, h0 + 0.1, st.trim, "i");
      if (detail >= 2) {
        b.box(fr, s0 + 0.1, s0 + 0.24, 0, 0.6, h0 - 0.3, h0 - 0.02, st.trim, "it");
        b.box(fr, s1 - 0.24, s1 - 0.1, 0, 0.6, h0 - 0.3, h0 - 0.02, st.trim, "it");
      }
      railing(b, fr, s0, s1, 0.85, h0 + 0.1, "Metal_2a2d30", detail >= 2);
    }
  } else if (st.kind === "modern" || st.kind === "tower") {
    const a0 = u0 + 0.14;
    const a1 = u1 - 0.14;
    const c0 = h0 + (st.balconies ? 0.12 : 0.95);
    const c1 = h1 - 0.5;
    b.rectWall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.32, wall, st.trim, glass);
    if (detail >= 2) mullions(b, fr, a0, a1, c0, c1, 0.32, st.frame, 2);
    if (st.fins && detail >= 1) b.box(fr, u0 - 0.08, u0 + 0.08, 0, 0.42, h0, h1, st.trim, "itb");
    if (st.balconies && detail >= 1) {
      b.box(fr, u0 + 0.12, u1 - 0.12, 0, 1.15, h0 - 0.14, h0, st.trim, "i");
      b.face([fr.p(u0 + 0.14, 1.12, h0), fr.p(u1 - 0.14, 1.12, h0), fr.p(u1 - 0.14, 1.12, h0 + 0.95), fr.p(u0 + 0.14, 1.12, h0 + 0.95)], "GlassRail_9db3ba", fr.ey);
      b.box(fr, u0 + 0.12, u1 - 0.12, 1.08, 1.15, h0 + 0.95, h0 + 1.0, st.frame);
    } else if (detail >= 2) {
      b.box(fr, a0, a1, 0, 0.1, c0 - 0.08, c0, st.trim, "i");
    }
  } else {
    const a0 = u0 + 0.4;
    const a1 = u1 - 0.4;
    const c0 = h0 + 0.9;
    const c1 = h1 - 0.65;
    b.rectWall(fr, u0, u1, h0, h1, a0, a1, c0, c1, 0.22, wall, st.trim, glass);
    if (detail >= 2) {
      mullions(b, fr, a0, a1, c0, c1, 0.22, st.frame, 2);
      b.box(fr, a0 - 0.1, a1 + 0.1, 0, 0.1, c0 - 0.08, c0, st.trim, "i");
    }
  }
}

function facade(b: MeshBuilder, fr: Frame, length: number, height: number, st: Style, detail: number, rng: SeededRandom): void {
  const { wall, ground: g, upperFloors, floorHeight } = st;
  const margin = 0.35;
  const bays = Math.max(1, Math.floor((length - 2 * margin) / st.bay));
  const bw = (length - 2 * margin) / bays;
  b.quad(fr, 0, margin, 0, height, wall);
  b.quad(fr, length - margin, length, 0, height, wall);
  for (let i = 0; i < bays; i++) {
    const u0 = margin + i * bw;
    groundCell(b, fr, u0, u0 + bw, st, detail, rng);
    for (let k = 0; k < upperFloors; k++) upperCell(b, fr, u0, u0 + bw, g + k * floorHeight, k, st, detail, rng);
  }
  if (upperFloors) b.box(fr, 0, length, 0, 0.14, g - 0.14, g + 0.1, st.trim, "i");
  if (st.kind === "republican") {
    b.box(fr, 0, length, 0, 0.32, height - 0.32, height, st.trim, "i");
    b.box(fr, 0, length, 0, 0.12, height - 0.5, height - 0.32, st.trim, "it");
    if (detail >= 2) {
      const n = Math.max(1, Math.floor(length / 0.5));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) * length) / n;
        b.box(fr, u - 0.1, u + 0.1, 0.12, 0.27, height - 0.5, height - 0.32, st.trim, "it");
      }
    }
    b.box(fr, 0, margin, 0, 0.07, 0, height - 0.5, st.trim, "ib");
    b.box(fr, length - margin, length, 0, 0.07, 0, height - 0.5, st.trim, "ib");
  } else if (st.kind === "commercial") {
    b.box(fr, 0, length, 0, 0.1, height - 0.2, height, st.trim, "i");
  } else {
    if (g >= 3.5) b.box(fr, 0, length, 0, 1.5, g - 0.75, g - 0.55, st.trim, "i");
    b.box(fr, 0, length, 0, 0.1, height - 0.18, height, st.trim, "i");
  }
}

// ------------------------------------------------------------------------------- footprints, roofs

export function signedArea(points: readonly Vec2[]): number {
  let doubled = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    doubled += a.x * b.z - b.x * a.z;
  }
  return doubled / 2;
}

/** Positive orientation in (x, z), duplicate and collinear vertices removed. */
export function cleanFootprint(points: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.05) out.push({ x: p.x, z: p.z });
  }
  if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) < 0.05) out.pop();
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[i];
      const c = out[(i + 1) % out.length];
      const l1 = Math.hypot(b.x - a.x, b.z - a.z);
      const l2 = Math.hypot(c.x - b.x, c.z - b.z);
      const cross = ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) / (l1 * l2);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z);
      if (Math.abs(cross) < 0.02 && dot > 0) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return signedArea(out) < 0 ? out.reverse() : out;
}

export function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function isConvex(points: readonly Vec2[]): boolean {
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const c = points[(i + 2) % points.length];
    if ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x) < -1e-6) return false;
  }
  return true;
}

/** Positive d moves a positively oriented polygon inward. */
export function offsetPolygon(points: readonly Vec2[], d: number): Vec2[] {
  const n = points.length;
  return points.map((p, i) => {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const e1 = norm(p.x - prev.x, p.z - prev.z);
    const e2 = norm(next.x - p.x, next.z - p.z);
    const n1 = { x: -e1.z, z: e1.x };
    const n2 = { x: -e2.z, z: e2.x };
    let bx = n1.x + n2.x;
    let bz = n1.z + n2.z;
    const len = Math.hypot(bx, bz);
    if (len < 1e-6) {
      bx = n1.x;
      bz = n1.z;
    } else {
      bx /= len;
      bz /= len;
    }
    const k = d / Math.max(0.4, bx * n1.x + bz * n1.z);
    return { x: p.x + bx * k, z: p.z + bz * k };
  });
}

function norm(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len };
}

function roof(b: MeshBuilder, points: readonly Vec2[], base: number, height: number, st: Style, area: number, rng: SeededRandom): void {
  const top = base + height;
  const n = points.length;
  if (st.kind === "republican" && isConvex(points)) {
    const inset = Math.min(2.6, 0.22 * Math.sqrt(area));
    const rise = inset * 0.62;
    const eave = offsetPolygon(points, -0.5);
    const ridge = offsetPolygon(points, inset);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      b.face([
        new Vector3(eave[i].x, top + 0.02, eave[i].z), new Vector3(eave[j].x, top + 0.02, eave[j].z),
        new Vector3(ridge[j].x, top + rise, ridge[j].z), new Vector3(ridge[i].x, top + rise, ridge[i].z),
      ], st.roof, UP);
      b.face([
        new Vector3(points[i].x, top, points[i].z), new Vector3(points[j].x, top, points[j].z),
        new Vector3(eave[j].x, top + 0.02, eave[j].z), new Vector3(eave[i].x, top + 0.02, eave[i].z),
      ], st.trim, UP.clone().negate());
    }
    b.face(ridge.map((p) => new Vector3(p.x, top + rise, p.z)), st.roof, UP);
    return;
  }
  const parapet = st.kind === "commercial" ? 0.6 : st.kind === "republican" ? 0.8 : 0.95;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const c = points[(i + 1) % n];
    const length = Math.hypot(c.x - a.x, c.z - a.z);
    if (length < 0.05) continue;
    const ex = new Vector3((c.x - a.x) / length, 0, (c.z - a.z) / length);
    const fr = new Frame(new Vector3(a.x, 0, a.z), ex, new Vector3(ex.z, 0, -ex.x));
    b.box(fr, 0, length, -0.25, 0, top, top + parapet, st.wall, "b", st.trim);
  }
  b.face(points.map((p) => new Vector3(p.x, top + 0.03, p.z)), st.kind === "republican" ? st.roof : st.roof, UP);
  if (area > 120) {
    const cx = points.reduce((s, p) => s + p.x, 0) / n;
    const cz = points.reduce((s, p) => s + p.z, 0) / n;
    if (!pointInPolygon(cx, cz, points)) return;
    const count = 1 + Math.floor(rng.next() * 3);
    for (let k = 0; k < count; k++) {
      const s = rng.uniform(2.0, Math.min(5.0, Math.sqrt(area) * 0.3));
      const ox = rng.uniform(-s, s);
      const oz = rng.uniform(-s, s);
      if (!pointInPolygon(cx + ox, cz + oz, points)) continue;
      const fr = Frame.at(cx + ox, 0, cz + oz, rng.uniform(0, 1.5));
      if (rng.next() < 0.6) b.box(fr, -s / 2, s / 2, -s / 2.6, s / 2.6, top, top + rng.uniform(1.8, 3.0), st.trim, "b");
      else b.cylinder(fr, 0, 0, top, top + 1.9, 0.9, 0.9, 12, "Paint_2e3336");
    }
  }
}

function pavilion(b: MeshBuilder, points: readonly Vec2[], base: number, height: number): void {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cz = points.reduce((s, p) => s + p.z, 0) / points.length;
  for (const p of points) {
    const d = norm(cx - p.x, cz - p.z);
    const fr = Frame.at(p.x + d.x * 0.45, base, p.z + d.z * 0.45);
    b.box(fr, -0.2, 0.2, -0.2, 0.2, 0, height - 0.35, "Stone_d8d2c4", "b");
  }
  const eave = offsetPolygon(points, -0.7);
  const top = base + height;
  for (let i = 0; i < eave.length; i++) {
    const a = eave[i];
    const c = eave[(i + 1) % eave.length];
    const out = new Vector3(c.z - a.z, 0, -(c.x - a.x));
    b.face([new Vector3(a.x, top - 0.35, a.z), new Vector3(c.x, top - 0.35, c.z), new Vector3(c.x, top, c.z), new Vector3(a.x, top, a.z)], "Concrete_d0cbc0", out);
  }
  b.face(eave.map((p) => new Vector3(p.x, top, p.z)), "Roof_8d8982", UP);
  b.face(eave.map((p) => new Vector3(p.x, top - 0.35, p.z)), "Concrete_d0cbc0", UP.clone().negate());
}

export interface FacadeBuildingInput {
  id: string;
  /** World footprint in metres. */
  footprint: readonly Vec2[];
  /** Ground level at the building reference point, and the lowest ground under it. */
  ground: number;
  bottom: number;
  height: number;
  archetype?: string;
  /** Overrides the wall material, e.g. stone for a heritage building. */
  wall?: string;
}

export interface Neighbour {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  polygon: readonly Vec2[];
}

export function neighbourOf(polygon: readonly Vec2[]): Neighbour {
  return {
    minX: Math.min(...polygon.map((p) => p.x)),
    minZ: Math.min(...polygon.map((p) => p.z)),
    maxX: Math.max(...polygon.map((p) => p.x)),
    maxZ: Math.max(...polygon.map((p) => p.z)),
    polygon,
  };
}

/** Chooses a family: plaza archetypes keep theirs; others follow height, seeded by ID. */
export function facadeKindFor(id: string, height: number, archetype?: string): FacadeKind {
  const mapped = archetype ? ARCHETYPE_KIND[archetype] : undefined;
  if (mapped) return mapped;
  const roll = new SeededRandom(`${id}:kind`).next();
  if (height >= 17) return roll < 0.55 ? "tower" : "modern";
  if (height <= 7.5) return roll < 0.55 ? "commercial" : "republican";
  return roll < 0.5 ? "republican" : roll < 0.78 ? "commercial" : "modern";
}

/**
 * Adds one building. Walls shared with a neighbour (party walls) stay plain; street walls get the
 * facade. `detail` 2 adds frames, mullions, cornice dentils and door panels; 1 keeps the openings.
 */
export function buildFacadeBuilding(b: MeshBuilder, input: FacadeBuildingInput, neighbours: readonly Neighbour[], detail: 1 | 2): void {
  const points = cleanFootprint(input.footprint);
  const area = signedArea(points);
  if (points.length < 3 || area < 6) return;
  const height = Math.max(3, input.height);
  const kind = facadeKindFor(input.id, height, input.archetype);
  if (kind === "pavilion") {
    pavilion(b, points, input.ground, height);
    return;
  }
  const rng = new SeededRandom(input.id);
  const st = makeStyle(kind, height, rng);
  if (input.archetype === "heritage_stone") st.wall = "Stone_cdc6b6";
  if (input.wall) st.wall = input.wall;
  const sink = Math.min(0, input.bottom - input.ground);
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const c = points[(i + 1) % n];
    const length = Math.hypot(c.x - a.x, c.z - a.z);
    if (length < 0.08) continue;
    const ex = new Vector3((c.x - a.x) / length, 0, (c.z - a.z) / length);
    const out = new Vector3(ex.z, 0, -ex.x);
    const fr = new Frame(new Vector3(a.x, input.ground, a.z), ex, out);
    if (sink < -0.01) b.quad(fr, 0, length, sink, 0, PLINTH);
    let hits = 0;
    for (const t of [0.25, 0.5, 0.75]) {
      const px = a.x + (c.x - a.x) * t + out.x * 0.7;
      const pz = a.z + (c.z - a.z) * t + out.z * 0.7;
      for (const nb of neighbours) {
        if (px >= nb.minX && px <= nb.maxX && pz >= nb.minZ && pz <= nb.maxZ && pointInPolygon(px, pz, nb.polygon)) {
          hits++;
          break;
        }
      }
    }
    if (hits >= 2 || length < 2.4) b.quad(fr, 0, length, 0, height, st.wall);
    else facade(b, fr, length, height, st, detail, rng);
  }
  roof(b, points, input.ground, height, st, area, rng);
}
