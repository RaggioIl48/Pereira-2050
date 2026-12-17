import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function buildZones(destination) {
  const source = new URL("../public/data/pereira-ampliada/", import.meta.url);
  const world = JSON.parse(readFileSync(new URL("world.json", source), "utf8"));
  const readData = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const sectors = readData("../src/domain/world/sectorCatalog.json");
  const allBuildings = [
    ...world.buildings,
    ...sectors.flatMap(({id}) => readData(new URL("sectors/" + id + "/sector.json", source)).buildings),
    ...readData("../src/domain/world/pinaresAlamos.data.json").buildings,
  ];
  const terrain = readFileSync(new URL("terrain.bin", source));
  const { cols, cellSize } = world.terrain;
  const { minX, minZ } = world.meta.bounds;
  for (const side of [3000, 3400, 3800]) {
    const radius = side / 2;
    const inside = ({x, z}) => Math.abs(x + 100) <= radius && Math.abs(z - 900) <= radius;
    const buildings = allBuildings.filter(b => b.footprint.length >= 3 && b.footprint.every(inside));
    const areas = world.areas.filter(a => a.polygon.every(inside));
    const rivers = world.rivers.filter(r => r.points.every(inside));
    const roads = [];
    const membership = new Map();
    for (const road of world.roads) {
      let run = [];
      let part = 0;
      function flush() {
        if (run.length >= 2) {
          const id = part++ === 0 ? road.id : road.id + "_parte_" + part;
          roads.push({ ...road, id, nodes: run });
          for (const node of run) membership.set(road.id + "/" + node.id, id);
        }
        run = [];
      }
      for (const node of road.nodes) {
        if (inside(node.position)) run.push(node);
        else flush();
      }
      flush();
    }
    const junctions = world.junctions.flatMap(j => {
      const members = j.members.flatMap(m => {
        const roadId = membership.get(m.roadId + "/" + m.nodeId);
        return roadId ? [{...m, roadId}] : [];
      });
      return new Set(members.map(m => m.roadId)).size > 1 ? [{...j, members}] : [];
    });
    const size = 1 + side / cellSize;
    const heights = Buffer.alloc(size * size * 2);
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const x = col - (radius + 100 + minX) / cellSize;
        const z = row - (radius - 900 + minZ) / cellSize;
        const i = Math.floor(x), j = Math.floor(z);
        const sample = (a,b) => terrain.readInt16LE(2 * (b * cols + a));
        const line = b => sample(i,b) + (x-i) * (sample(i+1,b) - sample(i,b));
        heights.writeInt16LE(Math.round(line(j) + (z-j) * (line(j+1)-line(j))), 2 * (row * size + col));
      }
    }
    const bounds = {minX:-radius-100, minZ:900-radius, maxX:radius-100, maxZ:900+radius};
    const meta = {...world.meta, bounds, name:"Plaza de Bolívar · " + side + " m", datasetId:"plaza-" + side};
    delete meta.bbox;
    const folder = join(destination, "plaza-" + side);
    mkdirSync(folder, {recursive:true});
    writeFileSync(join(folder,"world.json"), JSON.stringify({
      meta, buildings, roads, areas, rivers, junctions, terrain:{...world.terrain, rows:size, cols:size},
    }));
    writeFileSync(join(folder,"terrain.bin"), heights);
    console.log(side, buildings.length, roads.length, junctions.length);
  }
}
