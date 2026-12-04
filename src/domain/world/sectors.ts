import catalog from "./sectorCatalog.json";
import type { UrbanProject } from "../types";
import type { Place } from "./places";

// Navigation references, not neighborhood boundaries; sources in docs/EXPANDED_PEREIRA.md.
const REFERENCES: Place[] = [
  ...catalog.map(sector => sector.place),
  { id: "gobernacion-olaya", label: "Gobernación · Parque Olaya", x: 24.15, z: 607.47 },
  { id: "instituto-movilidad", label: "Instituto de Movilidad", x: 93.76, z: 697.16 },
  { id: "puentes-calle-17", label: "Puentes Calle 17 · Av. 30 de Agosto", x: 155, z: 635 },
  { id: "airport", label: "Aeropuerto Matecaña", x: -4804.8, z: -111.45 },
  { id: "cuba", label: "Cuba", x: -4912.59, z: 1104.19 },
  { id: "pinares", label: "Pinares", x: 818.41, z: 1195.34 },
  { id: "alamos", label: "Álamos · Calle 13", x: 391.18, z: 1856.94 },
  { id: "alfonso-lopez", label: "Alfonso López · Cra. 7 / Cl. 8", x: 1068.97, z: 80.61 },
];

export function sectorPlaces(project: UrbanProject): Place[] {
  if (project.metadata.datasetId !== "pereira-ampliada") return [];
  const parks = [
    { id: "circunvalar-fundadores", label: "Circunvalar · Fundadores", source: "area_osm_w554568378" },
    { id: "circunvalar-la-julia", label: "Circunvalar · La Julia", source: "area_osm_w975803778" },
    { id: "providencia", label: "Providencia · zona prioritaria", source: "area_osm_r6784972" },
    { id: "lorena", label: "La Lorena · parque", source: "area_osm_w1575103358" },
  ].flatMap(ref => {
    const area = project.areas.find(a => a.id === ref.source);
    if (!area?.polygon.length) return [];
    return [{ id: ref.id, label: ref.label,
      x: area.polygon.reduce((sum,p) => sum+p.x,0)/area.polygon.length,
      z: area.polygon.reduce((sum,p) => sum+p.z,0)/area.polygon.length }];
  });
  const bounds = project.metadata.bounds;
  return [...parks, ...REFERENCES].filter(p => bounds && p.x >= bounds.minX && p.x <= bounds.maxX && p.z >= bounds.minZ && p.z <= bounds.maxZ);
}
