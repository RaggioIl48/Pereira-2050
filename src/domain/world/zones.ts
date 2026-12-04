import type { Area, Building, Vec2 } from "../types";
import { plazaPlace } from "./places";
import { GOBERNACION_PLAZA_AREA_ID } from "./gobernacionSector";
import {
  BOLIVAR_MONUMENT_SPEC, CATHEDRAL_ID, isBolivarMonument, PLAZA_BOLIVAR_AREA_ID, PLAZA_BOLIVAR_BUILDINGS,
  PLAZA_GRID_ANGLE_DEG, PLAZA_KIOSK_POSITION, polygonCentroid,
} from "./plazaBolivar";

export type ZoneCentre =
  | { kind: "plazaPlace" }
  | { kind: "area"; areaId: string }
  | { kind: "point"; point: Vec2 };

export interface LandmarkModelSpec {
  referenceWidth: number;
  referenceDepth: number;
  referenceHeight: number;
  rotationDeg: number;
  offset: Vec2;
  /**
   * The model's long x axis follows the building's width (and its z axis the depth), instead of the
   * cathedral convention (x across the depth, z along the width).
   */
  swapFootprintAxes?: boolean;
}

export interface ZoneLandmark {
  buildingId: string;
  modelUrl: string;
  model: LandmarkModelSpec;
}

export interface ZoneBuildingSpec {
  id: string;
  archetype: string;
  referenceHeight?: number;
  observedFloors?: number;
  heightEvidence: "observed" | "derived" | "estimated";
}

export interface ZoneStreetLife {
  plazaAreaId?: string;
  radiusM: number;
  gridAngleDeg: number;
  plazaPeople: number;
  seed: string;
  kioskPosition?: Vec2;
}

export interface ZoneSpec {
  id: string;
  label: string;
  centre: ZoneCentre;
  fullRadiusM: number;
  liteRadiusM: number;
  streetLife?: ZoneStreetLife;
  landmarks: readonly ZoneLandmark[];
  buildingSpecs: readonly ZoneBuildingSpec[];
  sources: readonly string[];
}

export interface ResolvedZone { zone: ZoneSpec; centre: Vec2 }

export const DETAIL_RADIUS_FULL_M = 105;
export const DETAIL_RADIUS_LITE_M = 150;
export const STREET_LIFE_RADIUS_M = 165;

export const CATHEDRAL_MODEL: LandmarkModelSpec = {
  referenceWidth: 83.41,
  referenceDepth: 47.63,
  referenceHeight: 25,
  rotationDeg: 82.4,
  offset: { x: 6.9, z: -4.27 },
};

/** Bolívar Desnudo (PLAZA-1), bundled GLB relative to the base URL. Its +X is the leap direction. */
export const BOLIVAR_MODEL_URL = "models/plaza-bolivar/bolivar-desnudo.glb";
export const BOLIVAR_MODEL: LandmarkModelSpec = {
  referenceWidth: BOLIVAR_MONUMENT_SPEC.width,
  referenceDepth: BOLIVAR_MONUMENT_SPEC.depth,
  referenceHeight: BOLIVAR_MONUMENT_SPEC.height,
  rotationDeg: 0,
  offset: { x: 0, z: 0 },
  swapFootprintAxes: true,
};

const heightEvidence = { observado: "observed", derivado: "derived", estimado: "estimated" } as const;

export const PLAZA_BOLIVAR_STREET_LIFE: ZoneStreetLife = {
  plazaAreaId: PLAZA_BOLIVAR_AREA_ID,
  radiusM: STREET_LIFE_RADIUS_M,
  gridAngleDeg: PLAZA_GRID_ANGLE_DEG,
  plazaPeople: 60,
  seed: "pereira-street-life",
  kioskPosition: PLAZA_KIOSK_POSITION,
};

export const PLAZA_BOLIVAR_ZONE: ZoneSpec = {
  id: "plaza-bolivar",
  label: "Plaza de Bolívar",
  centre: { kind: "plazaPlace" },
  fullRadiusM: DETAIL_RADIUS_FULL_M,
  liteRadiusM: DETAIL_RADIUS_LITE_M,
  streetLife: PLAZA_BOLIVAR_STREET_LIFE,
  landmarks: [{ buildingId: CATHEDRAL_ID, modelUrl: "models/plaza-bolivar/cathedral.glb", model: CATHEDRAL_MODEL }],
  buildingSpecs: PLAZA_BOLIVAR_BUILDINGS.map((spec) => ({
    id: spec.id, archetype: spec.archetype, referenceHeight: spec.referenceHeight,
    observedFloors: spec.observedFloors, heightEvidence: heightEvidence[spec.heightBasis],
  })),
  sources: ["src/domain/world/plazaBolivar.ts", "docs/evidence/G1/UNITY-PORT-1/README.md",
    "https://www.openstreetmap.org/way/384169521"],
};

export const VIADUCT_ZONE: ZoneSpec = {
  id: "viaducto",
  label: "Viaducto César Gaviria Trujillo",
  // Arithmetic mean of the eight carriageway nodes returned by viaductRoads
  // in public/data/pereira-ampliada/world.json. The registers are presentation data.
  centre: { kind: "point", point: { x: 905.14875, z: -264.92875 } },
  fullRadiusM: 40,
  liteRadiusM: 80,
  streetLife: { radiusM: 75, gridAngleDeg: 0, plazaPeople: 0, seed: "pereira-viaducto" },
  landmarks: [],
  buildingSpecs: [],
  sources: ["public/data/pereira-ampliada/world.json", "docs/evidence/G1/VIADUCTO-2/REFERENCIAS.md"],
};

function viaductApproachZone(id: string, label: string, point: Vec2): ZoneSpec {
  return {
    id, label, centre: { kind: "point", point },
    fullRadiusM: 0, liteRadiusM: 48, landmarks: [], buildingSpecs: [], sources: VIADUCT_ZONE.sources,
  };
}

// Metric placement from the Ciudad Victoria asset manifest.
export const CIUDAD_VICTORIA_PLAZA = {
  areaId: "area_osm_r6038771",
  modelUrl: "models/zones/ciudad-victoria/plaza-civica-ciudad-victoria.glb",
  position: { x: 243.6, z: 335.8 },
  rotationDeg: -7,
  lowerTerraceM: 2.48,
};

export const CIUDAD_VICTORIA_ZONE: ZoneSpec = {
  id: "ciudad-victoria",
  label: "Ciudad Victoria",
  centre: { kind: "area", areaId: CIUDAD_VICTORIA_PLAZA.areaId },
  fullRadiusM: 90,
  liteRadiusM: 140,
  streetLife: {
    plazaAreaId: CIUDAD_VICTORIA_PLAZA.areaId,
    radiusM: 165,
    gridAngleDeg: -7,
    plazaPeople: 48,
    seed: "pereira-ciudad-victoria",
  },
  landmarks: [
    {
      buildingId: "bld_osm_w483566203",
      modelUrl: "models/zones/ciudad-victoria/torre-central.glb",
      model: {
        referenceWidth: 70.17,
        referenceDepth: 46.3,
        referenceHeight: 9,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w483566195",
      modelUrl: "models/zones/ciudad-victoria/lucy-tejada.glb",
      model: {
        referenceWidth: 70.97,
        referenceDepth: 55.84,
        referenceHeight: 9,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w132158834",
      modelUrl: "models/zones/ciudad-victoria/exito-victoria.glb",
      model: {
        referenceWidth: 137.15,
        referenceDepth: 125.46,
        referenceHeight: 12,
        rotationDeg: -97,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_r7428557",
      modelUrl: "models/zones/ciudad-victoria/estacion-victoria.glb",
      model: {
        referenceWidth: 24.55,
        referenceDepth: 7.57,
        referenceHeight: 12,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w806202994",
      modelUrl: "models/zones/ciudad-victoria/iglesia-san-jose.glb",
      model: {
        referenceWidth: 55.77,
        referenceDepth: 36.97,
        referenceHeight: 3,
        rotationDeg: -97,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w511379937",
      modelUrl: "models/zones/ciudad-victoria/centro-comercial-victoria.glb",
      model: {
        referenceWidth: 76.7,
        referenceDepth: 71.05,
        referenceHeight: 9,
        rotationDeg: 83,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
  ],
  buildingSpecs: [
    {
      id: "bld_osm_w483566203",
      archetype: "commercial_gallery",
      referenceHeight: 14,
      observedFloors: 4,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w511379939",
      archetype: "office_tower",
      referenceHeight: 16,
      observedFloors: 5,
      heightEvidence: "derived",
    },
    {
      id: "bld_osm_w511379938",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w511379936",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w806202968",
      archetype: "republican_arcade",
      referenceHeight: 5.5,
      observedFloors: 1,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w806197169",
      archetype: "office_tower",
      referenceHeight: 15,
      observedFloors: 5,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w806207248",
      archetype: "office_tower",
      referenceHeight: 15,
      observedFloors: 5,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w1569766547",
      archetype: "plaza_pavilion",
      referenceHeight: 5.5,
      observedFloors: 1,
      heightEvidence: "estimated",
    },
  ],
  sources: [
    "public/models/zones/ciudad-victoria/manifest.json",
    "docs/evidence/G1/CIUDAD-VICTORIA-1/REFERENCIAS.md",
    "https://www.openstreetmap.org/relation/6038771",
    "https://www.openstreetmap.org/way/132158834",
    "https://www.openstreetmap.org/way/483566195",
    "https://www.openstreetmap.org/relation/7428557",
    "https://www.openstreetmap.org/way/806202994",
  ],
};

export const GOBERNACION_ZONE: ZoneSpec = {
  id: "gobernacion-puentes",
  label: "Gobernación · Parque Olaya",
  centre: { kind: "area", areaId: GOBERNACION_PLAZA_AREA_ID },
  fullRadiusM: 90,
  liteRadiusM: 180,
  landmarks: [
    {
      buildingId: "bld_osm_w152344194",
      modelUrl: "models/zones/gobernacion/gobernacion-risaralda.glb",
      model: {
        referenceWidth: 73.96,
        referenceDepth: 31.71,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w511368006",
      modelUrl: "models/zones/gobernacion/gobernacion-anexo-asamblea.glb",
      model: {
        referenceWidth: 28.03,
        referenceDepth: 51.97,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w384169725",
      modelUrl: "models/zones/gobernacion/instituto-movilidad.glb",
      model: {
        referenceWidth: 56.62,
        referenceDepth: 44.68,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w909873373",
      modelUrl: "models/zones/gobernacion/estacion-ferrocarril-olaya.glb",
      model: {
        referenceWidth: 45.17,
        referenceDepth: 32.58,
        referenceHeight: 9,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
  ],
  buildingSpecs: [
    {
      id: "bld_osm_w511368005",
      archetype: "office_tower",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "derived",
    },
    {
      id: "bld_osm_w152344195",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 2,
      heightEvidence: "derived",
    },
  ],
  sources: [
    "public/models/zones/gobernacion/manifest.json",
    "docs/evidence/G1/GOBERNACION-PUENTES/CONTRATO-COORDENADAS-ALTURAS.md",
    "https://www.openstreetmap.org/way/152344194",
    "https://www.openstreetmap.org/way/511368006",
    "https://www.openstreetmap.org/way/384169725",
    "https://www.openstreetmap.org/way/909873373",
  ],
};

// Small building clusters beside the existing approach roads, based on the open-data footprints.
export const ZONES: readonly ZoneSpec[] = [
  PLAZA_BOLIVAR_ZONE,
  VIADUCT_ZONE,
  viaductApproachZone("viaducto-pereira", "Acceso Pereira", { x: 778, z: 85 }),
  viaductApproachZone("viaducto-dosquebradas", "Acceso Dosquebradas", { x: 1090, z: -596 }),
  CIUDAD_VICTORIA_ZONE,
  GOBERNACION_ZONE,
  {
    id: "circunvalar-fundadores", label: "Circunvalar · Fundadores",
    centre: { kind: "area", areaId: "area_osm_w554568378" },
    fullRadiusM: 75, liteRadiusM: 165,
    landmarks: [{
      buildingId: "bld_osm_w806198864",
      modelUrl: "models/zones/circunvalar/edificio-capitol-circunvalar.glb",
      model: {
        referenceWidth: 18.57, referenceDepth: 21.63, referenceHeight: 24,
        rotationDeg: 2, offset: { x: 0, z: 0 }, swapFootprintAxes: true,
      },
    }],
    buildingSpecs: [
      { id: "bld_osm_w547107594", archetype: "commercial_gallery", observedFloors: 1, heightEvidence: "derived" },
    ],
    sources: ["https://www.openstreetmap.org/way/554568378", "https://www.openstreetmap.org/way/547107594"],
  },
  {
    id: "circunvalar-la-julia", label: "Circunvalar · La Julia",
    centre: { kind: "area", areaId: "area_osm_w975803778" },
    fullRadiusM: 75, liteRadiusM: 165, landmarks: [],
    buildingSpecs: [
      { id: "bld_osm_w1125011355", archetype: "commercial_gallery", heightEvidence: "estimated" },
    ],
    sources: ["https://www.openstreetmap.org/way/975803778", "https://www.openstreetmap.org/way/1125011355"],
  },
];

function byId(a: ZoneSpec, b: ZoneSpec): number {
  return a.id < b.id ? -1 : Number(a.id > b.id);
}

export function resolveZones(zones: readonly ZoneSpec[], areas: readonly Area[]): ResolvedZone[] {
  return [...zones].sort(byId).flatMap((zone) => {
    const source = zone.centre;
    let centre: Vec2 | undefined;
    if (source.kind === "point") centre = source.point;
    else if (source.kind === "plazaPlace") {
      const place = plazaPlace(areas);
      if (place) centre = { x: place.x, z: place.z };
    } else {
      const area = areas.find(({ id, polygon }) => id === source.areaId && polygon.length > 0);
      if (area) centre = polygonCentroid(area.polygon);
    }
    return centre ? [{ zone, centre }] : [];
  });
}

const specsByZone = new WeakMap<ZoneSpec, ReadonlyMap<string, ZoneBuildingSpec>>();

function buildingSpecs(zone: ZoneSpec): ReadonlyMap<string, ZoneBuildingSpec> {
  let index = specsByZone.get(zone);
  if (!index) {
    index = new Map(zone.buildingSpecs.map((spec) => [spec.id, spec]));
    specsByZone.set(zone, index);
  }
  return index;
}

export function zoneDetailLevel(
  building: Building, zones: readonly ResolvedZone[], loadedLandmarks?: ReadonlySet<string>
): 0 | 1 | 2 {
  // The Cathedral's unloaded fallback is the legacy handmade procedural exterior. The monument is a
  // sculpture: it never gets facades.
  if (building.modelId || building.id === CATHEDRAL_ID || isBolivarMonument(building) || loadedLandmarks?.has(building.id)) return 0;
  let level: 0 | 1 = 0;
  for (const { zone, centre } of zones) {
    if (buildingSpecs(zone).has(building.id)) return 2;
    const distance = Math.hypot(building.position.x - centre.x, building.position.z - centre.z);
    if (distance <= zone.fullRadiusM) return 2;
    if (distance <= zone.liteRadiusM) level = 1;
  }
  return level;
}

const registeredById = [...ZONES].sort(byId);

export function zoneBuildingSpec(id: string, zones?: readonly ZoneSpec[]): ZoneBuildingSpec | undefined {
  for (const zone of zones ? [...zones].sort(byId) : registeredById) {
    const spec = buildingSpecs(zone).get(id);
    if (spec) return spec;
  }
}

export function zoneOwning(point: Vec2, zones: readonly ResolvedZone[]): ResolvedZone | undefined {
  let owner: ResolvedZone | undefined;
  let best = Infinity;
  for (const candidate of zones) {
    const streetLife = candidate.zone.streetLife;
    if (!streetLife) continue;
    const distance = Math.hypot(point.x - candidate.centre.x, point.z - candidate.centre.z);
    if (distance > streetLife.radiusM) continue;
    if (distance < best || (distance === best && owner && byId(candidate.zone, owner.zone) < 0)) {
      best = distance;
      owner = candidate;
    }
  }
  return owner;
}
