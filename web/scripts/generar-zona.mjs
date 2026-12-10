import { readFileSync, writeFileSync } from "node:fs";

const dataset = new URL("../../public/data/pereira-ampliada/", import.meta.url);
const world = JSON.parse(readFileSync(new URL("world.json", dataset), "utf8"));
const terrain = readFileSync(new URL("terrain.bin", dataset));
const radius = 360;
const step = 10;
const plaza = world.areas.find((area) => area.id === "area_osm_r6038748");
if (!plaza) throw new Error("La Plaza de Bolívar no está en el conjunto de datos");

const round = (n) => Math.round(n * 10) / 10;
const pack = (points) => points.flatMap(({ x, z }) => [round(x), round(z)]);
const within = ({ x, z }, limit = radius) => Math.abs(x) <= limit && Math.abs(z) <= limit;

function elevation(x, z) {
  const { cellSize, cols, rows } = world.terrain;
  const { minX, minZ } = world.meta.bounds;
  const u = (x - minX) / cellSize;
  const v = (z - minZ) / cellSize;
  const col = Math.floor(u);
  const row = Math.floor(v);
  if (col < 0 || row < 0 || col + 1 >= cols || row + 1 >= rows) {
    throw new Error("La zona excede el terreno disponible");
  }
  const read = (c, r) => terrain.readInt16LE((r * cols + c) * 2) / 10;
  const top = read(col, row) + (read(col + 1, row) - read(col, row)) * (u - col);
  const bottom = read(col, row + 1) + (read(col + 1, row + 1) - read(col, row + 1)) * (u - col);
  return round(top + (bottom - top) * (v - row));
}

const heights = [];
for (let z = -radius; z <= radius; z += step) {
  for (let x = -radius; x <= radius; x += step) heights.push(elevation(x, z));
}

const buildings = world.buildings.flatMap(({ id, height, footprint }) => {
  const x = footprint.reduce((sum, point) => sum + point.x, 0) / footprint.length;
  const z = footprint.reduce((sum, point) => sum + point.z, 0) / footprint.length;
  if (footprint.length < 3 || !within({ x, z })) return [];
  const cathedral = id === "bld_osm_w384169521";
  return [[cathedral ? 25 : round(height), cathedral ? 1 : 0, pack(footprint)]];
});

const roads = world.roads.flatMap(({ tunnel, width, type, nodes }) => {
  if (tunnel || nodes.length < 2) return [];
  const segments = [];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1].position;
    const b = nodes[i].position;
    // Clip each centreline segment to the square, including segments with both ends outside.
    let start = 0;
    let end = 1;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    for (const [position, delta] of [[a.x, dx], [a.z, dz]]) {
      if (!delta) {
        if (Math.abs(position) > radius) end = -1;
      } else {
        const t1 = (-radius - position) / delta;
        const t2 = (radius - position) / delta;
        start = Math.max(start, Math.min(t1, t2));
        end = Math.min(end, Math.max(t1, t2));
      }
    }
    if (end <= start || dx === 0 && dz === 0) continue;
    const points = [start, end].map((t) => ({ x: a.x + dx * t, z: a.z + dz * t }));
    segments.push(...pack(points));
  }
  return segments.length ? [[width, type === "peatonal" ? 1 : 0, segments]] : [];
});

const spaces = world.areas.flatMap(({ id, type, polygon }) => {
  const style = id === plaza.id ? 1 : ["parque", "verde"].includes(type) ? 2 : 0;
  return style && polygon.length >= 3 && polygon.every((point) => within(point))
    ? [[style, pack(polygon)]] : [];
});

const output = new URL("../zona.json", import.meta.url);
writeFileSync(output, JSON.stringify({ radius, step, heights, buildings, roads, spaces }) + "\n");
console.log(`${buildings.length} edificios y ${roads.length} vías en ${output.pathname}`);
