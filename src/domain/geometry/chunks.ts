import { Building } from "../types";

/** Groups buildings by map tile, so that an edit rebuilds one tile and not the whole city. */
export function groupByChunk(buildings: readonly Building[], chunkSize: number): Map<string, Building[]> {
  const chunks = new Map<string, Building[]>();
  for (const building of buildings) {
    const key = `${Math.floor(building.position.x / chunkSize)}:${Math.floor(building.position.z / chunkSize)}`;
    const chunk = chunks.get(key);
    if (chunk) chunk.push(building);
    else chunks.set(key, [building]);
  }
  return chunks;
}
