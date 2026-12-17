import { detailDistance } from "./sectors/sectorSettings";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Edges } from "@react-three/drei";
import { ThreeEvent } from "@react-three/fiber";
import { Building } from "../domain/types";
import { GroundFn } from "../domain/terrain";
import { groupByChunk } from "../domain/geometry/chunks";
import { demolishBuildingById } from "../state/demolish";
import { PLAZA_BOLIVAR_ZONE, resolveZones, ZONES, zoneBuildingSpec, zoneDetailLevel, type ZoneBuildingSpec, type ZoneLandmark } from "../domain/world/zones";
import { landmarkPlacement } from "./geometry/cathedralModel";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { buildBuildingArrays } from "./geometry/buildingGeometry";
import { buildFoundationArrays } from "./geometry/foundationGeometry";
import { foundationPlan } from "../domain/geometry/foundation";
import { CATHEDRAL_ID } from "../domain/world/worldToProject";
import { modularDressingFor } from "../domain/world/modularDressing";
import type { ModularSelectionResult } from "../domain/world/modularAssetCatalog";
import { loadModularCatalogAsset } from "./modularBuildingLoader";
import { styleFacades } from "./geometry/facadeMaterial";
import {
  buildDetailedGeometry,
  buildingNeighbour,
  DETAIL_CHUNK_M,
  DetailLevel,
} from "./geometry/facadeKit/detailedBuildings";
import type { Neighbour } from "./geometry/facadeKit/facades";
import { ModelBuilding, ModelBuildingsLayer } from "./ModelBuildingsLayer";
import { DressedBuildingInstances } from "./DressedBuildingInstances";
import { useGroundDrag } from "./interaction/useGroundDrag";
import { getPlazaBuildingSpec, isBolivarMonument } from "../domain/world/plazaBolivar";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";
import { stylePlazaFacades } from "./geometry/plazaBolivar/plazaMaterials";
import { applySurfaceMaterials, groupMaterial } from "./materials/surfaceMaterials";
import { readQualitySettings } from "./rendering/renderQuality";

const IMPORT_URL = import.meta.env.BASE_URL;
const CHUNK_SIZE_M = 250;
const NEIGHBOUR_MARGIN_M = 4;
const chunkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
chunkMaterial.onBeforeCompile = styleFacades;
const plazaMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
plazaMaterial.onBeforeCompile = stylePlazaFacades;

function toGeometry(buildings: readonly Building[], groundAt: GroundFn) {
  const arrays = buildBuildingArrays(buildings, groundAt);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(arrays.positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(arrays.normals, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(arrays.colors, 3));
  geometry.setAttribute("facadeUv", new THREE.BufferAttribute(arrays.facadeUvs, 2));
  return { geometry, owners: arrays.owners };
}

/** Pointer handlers shared by merged tiles: a hit's `faceIndex` finds its building through `owners`. */
function tileHandlers(buildings: readonly Building[], owners: Uint32Array) {
  return {
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (state.activeTool === "demolish" && e.faceIndex !== undefined) {
        e.stopPropagation();
        const bld = buildings[owners[e.faceIndex]];
        if (bld && state.hoverBuildingId !== bld.id) {
          state.setHoverBuildingId(bld.id);
        }
      }
    },
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (e.button !== 0 || isImmersive(state.viewMode) || e.faceIndex === undefined) return;
      if (state.activeTool === "demolish") {
        e.stopPropagation();
        const bld = buildings[owners[e.faceIndex]];
        if (!bld) return;
        if (demolishBuildingById(bld.id) && state.selection?.kind === "building" && state.selection.id === bld.id) {
          state.clearSelection();
        }
        state.setHoverBuildingId(null);
        return;
      }
      if (state.activeTool !== "select") return;
      e.stopPropagation();
      state.selectBuilding(buildings[owners[e.faceIndex]].id);
    },
  };
}

const BuildingChunk: React.FC<{ buildings: readonly Building[]; groundAt: GroundFn; plaza?: boolean }> = React.memo(
  ({ buildings, groundAt, plaza }) => {
    const { geometry, owners } = useMemo(() => toGeometry(buildings, groundAt), [buildings, groundAt]);
    useEffect(() => () => geometry.dispose(), [geometry]);
    const handlers = useMemo(() => tileHandlers(buildings, owners), [buildings, owners]);

    return (
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
        name={plaza ? "plaza-facades-pbr" : undefined}
        material={plaza ? plazaMaterial : chunkMaterial}
        {...handlers}
      />
    );
  }
);
BuildingChunk.displayName = "BuildingChunk";

const foundationMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Plinths, stepped footings and piles of a tile, as their own mesh under the buildings (SPRINT-2). */
const FoundationChunk: React.FC<{ buildings: readonly Building[]; groundAt: GroundFn }> = React.memo(({ buildings, groundAt }) => {
  const { geometry, owners } = useMemo(() => {
    const arrays = buildFoundationArrays(buildings, groundAt, undefined, buildings.map((b) => foundationPlan(b, groundAt)));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arrays.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(arrays.normals, 3));
    g.setAttribute("color", new THREE.BufferAttribute(arrays.colors, 3));
    return { geometry: g, owners: arrays.owners };
  }, [buildings, groundAt]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const handlers = useMemo(() => tileHandlers(buildings, owners), [buildings, owners]);
  if (owners.length === 0) return null;
  return <mesh geometry={geometry} castShadow receiveShadow material={foundationMaterial} name="building-foundations" {...handlers} />;
});
FoundationChunk.displayName = "FoundationChunk";

type LoadedDressing = { object: THREE.Group; size: THREE.Vector3 };
const dressingKey = (selection: ModularSelectionResult) => `${selection.asset.id}:${selection.variant.id}`;

/**
 * Catalog models of the GIS sector buildings (modularDressing.ts), loaded once per model and variant.
 * Returns the selection of every dressed building and the models loaded so far.
 */
function useModularDressings(buildings: readonly Building[]) {
  const dressings = useMemo(() => {
    const map = new Map<string, ModularSelectionResult>();
    for (const b of buildings) {
      const selection = modularDressingFor(b);
      if (selection) map.set(b.id, selection);
    }
    return map;
  }, [buildings]);
  const keys = useMemo(() => {
    const unique = new Map<string, ModularSelectionResult>();
    for (const s of dressings.values()) unique.set(dressingKey(s), s);
    return unique;
  }, [dressings]);
  const keyList = [...keys.keys()].sort().join("|");
  const [loaded, setLoaded] = useState<ReadonlyMap<string, LoadedDressing>>(new Map());
  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;
  useEffect(() => {
    const controller = new AbortController();
    keys.forEach((selection, key) => {
      if (loadedRef.current.has(key)) return;
      void loadModularCatalogAsset(selection.asset, { baseUrl: IMPORT_URL, signal: controller.signal, variantId: selection.variant.id })
        .then(({ object, size }) => {
          if (controller.signal.aborted) return disposeBuildingModel(object);
          setLoaded((previous) => new Map(previous).set(key, { object, size }));
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) console.warn("Se conserva el volumen procedural para " + key, error);
        });
    });
    // Loaded models stay for the session: a later edit may pick them again.
    return () => controller.abort();
  }, [keyList, keys]);
  return { dressings, loaded };
}

/**
 * The selected dressed building: a clone of its catalog model, drawn, dragged and edited like an
 * imported model. The others are instanced by `DressedBuildingInstances` (PERF-MOTOR).
 */
const DressedBuilding: React.FC<{ building: Building; model: LoadedDressing }> = ({ building, model }) => {
  const object = useMemo(() => model.object.clone(true), [model]);
  return <ModelBuilding building={building} bundledObject={object} />;
};

/** Buildings drawn with a flat floor over a separate foundation; landmarks keep their own base. */
export function hasFoundation(building: Building): boolean {
  return building.id !== CATHEDRAL_ID && !isBolivarMonument(building) && !getPlazaBuildingSpec(building.id);
}

const neighbourCache = new WeakMap<Building, Neighbour>();
function cachedNeighbour(building: Building): Neighbour {
  let neighbour = neighbourCache.get(building);
  if (!neighbour) {
    neighbour = buildingNeighbour(building);
    neighbourCache.set(building, neighbour);
  }
  return neighbour;
}

/** A tile of buildings with facades that have depth (facade kit), textured with the PBR library. */
const DetailedChunk: React.FC<{
  buildings: readonly Building[];
  near: readonly Building[];
  groundAt: GroundFn;
  levelOf: (building: Building) => DetailLevel;
  specOf: (id: string) => ZoneBuildingSpec | undefined;
}> = React.memo(({ buildings, near, groundAt, levelOf, specOf }) => {
  const { geometry, materials, owners } = useMemo(
    () => buildDetailedGeometry(buildings, groundAt, near.map(cachedNeighbour), levelOf, specOf),
    [buildings, near, groundAt, levelOf, specOf]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(() => materials.map(groupMaterial), [materials]);
  const handlers = useMemo(() => tileHandlers(buildings, owners), [buildings, owners]);
  return <mesh name="detailed-facades" geometry={geometry} material={material} castShadow receiveShadow {...handlers} />;
});
DetailedChunk.displayName = "DetailedChunk";

const HoveredBuilding: React.FC<{ building: Building; groundAt: GroundFn }> = ({ building, groundAt }) => {
  const single = useMemo(() => [building], [building]);
  const { geometry } = useMemo(() => toGeometry(single, groundAt), [single, groundAt]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} raycast={() => null}>
      <meshLambertMaterial vertexColors onBeforeCompile={styleFacades} emissive="#ef4444" emissiveIntensity={0.65} />
      <Edges threshold={15} color="#dc2626" />
    </mesh>
  );
};

/** Outline box around a detailed building (its facade geometry is too fine for edge lines). */
const OutlineBox: React.FC<{ geometry: THREE.BufferGeometry; color: string }> = ({ geometry, color }) => {
  const box = useMemo(() => {
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox ?? new THREE.Box3();
    const size = bounds.getSize(new THREE.Vector3());
    const centre = bounds.getCenter(new THREE.Vector3());
    return { size, centre };
  }, [geometry]);
  return (
    <mesh position={box.centre} raycast={() => null}>
      <boxGeometry args={[box.size.x + 0.3, box.size.y + 0.3, box.size.z + 0.3]} />
      <meshBasicMaterial color={color} wireframe />
    </mesh>
  );
};

function useSingleDetailed(building: Building, groundAt: GroundFn, near: readonly Building[], levelOf: (b: Building) => DetailLevel,
  specOf: (id: string) => ZoneBuildingSpec | undefined
) {
  const single = useMemo(() => [building], [building]);
  const built = useMemo(
    () => buildDetailedGeometry(single, groundAt, near.map(cachedNeighbour), levelOf, specOf),
    [single, groundAt, near, levelOf, specOf]
  );
  useEffect(() => () => built.geometry.dispose(), [built]);
  const material = useMemo(() => built.materials.map(groupMaterial), [built]);
  return { geometry: built.geometry, material };
}

const HoveredDetailedBuilding: React.FC<{
  building: Building;
  groundAt: GroundFn;
  near: readonly Building[];
  levelOf: (b: Building) => DetailLevel;
  specOf: (id: string) => ZoneBuildingSpec | undefined;
}> = ({ building, groundAt, near, levelOf, specOf }) => {
  const { geometry } = useSingleDetailed(building, groundAt, near, levelOf, specOf);
  return <OutlineBox geometry={geometry} color="#dc2626" />;
};

function demolishOrDrag(building: Building, handlers: ReturnType<typeof useGroundDrag>) {
  return {
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (state.activeTool === "demolish") {
        e.stopPropagation();
        if (state.hoverBuildingId !== building.id) {
          state.setHoverBuildingId(building.id);
        }
        return;
      }
      // Must keep running the drag handler that the spread above provides.
      handlers.onPointerMove(e);
    },
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (e.button === 0 && state.activeTool === "demolish") {
        e.stopPropagation();
        if (demolishBuildingById(building.id)) state.clearSelection();
        state.setHoverBuildingId(null);
        return;
      }
      handlers.onPointerDown(e);
    },
  };
}

const SelectedBuilding: React.FC<{ building: Building; groundAt: GroundFn }> = ({ building, groundAt }) => {
  const single = useMemo(() => [building], [building]);
  const { geometry } = useMemo(() => toGeometry(single, groundAt), [single, groundAt]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const handlers = useGroundDrag(building.id, building.position, groundAt(building.position.x, building.position.z));

  return (
    <mesh geometry={geometry} {...handlers} {...demolishOrDrag(building, handlers)}>
      <meshLambertMaterial vertexColors onBeforeCompile={styleFacades} emissive="#38bdf8" emissiveIntensity={0.45} />
      <Edges threshold={15} color="#0284c7" />
    </mesh>
  );
};

const SelectedDetailedBuilding: React.FC<{
  building: Building;
  groundAt: GroundFn;
  near: readonly Building[];
  levelOf: (b: Building) => DetailLevel;
  specOf: (id: string) => ZoneBuildingSpec | undefined;
}> = ({ building, groundAt, near, levelOf, specOf }) => {
  const { geometry, material } = useSingleDetailed(building, groundAt, near, levelOf, specOf);
  const handlers = useGroundDrag(building.id, building.position, groundAt(building.position.x, building.position.z));
  return (
    <group>
      <mesh geometry={geometry} material={material} castShadow receiveShadow {...handlers} {...demolishOrDrag(building, handlers)} />
      <OutlineBox geometry={geometry} color="#0284c7" />
    </group>
  );
};

function overlaps(a: { minX: number; minZ: number; maxX: number; maxZ: number }, b: { minX: number; minZ: number; maxX: number; maxZ: number }) {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minZ <= b.maxZ && b.minZ <= a.maxZ;
}

/** Buildings whose outline can touch any building of `group`: candidates for shared (party) walls. */
function nearBuildings(group: readonly Building[], all: readonly Building[]): Building[] {
  const bounds = group.map(cachedNeighbour);
  const box = {
    minX: Math.min(...bounds.map((b) => b.minX)) - NEIGHBOUR_MARGIN_M,
    minZ: Math.min(...bounds.map((b) => b.minZ)) - NEIGHBOUR_MARGIN_M,
    maxX: Math.max(...bounds.map((b) => b.maxX)) + NEIGHBOUR_MARGIN_M,
    maxZ: Math.max(...bounds.map((b) => b.maxZ)) + NEIGHBOUR_MARGIN_M,
  };
  return all.filter((b) => !b.modelId && overlaps(box, cachedNeighbour(b)));
}

function sameItems<T>(a: readonly T[] | undefined, b: readonly T[]): boolean {
  return Boolean(a) && a!.length === b.length && a!.every((item, i) => item === b[i]);
}

/**
 * The city is split into tiles of merged geometry: 20,000 separate meshes would not run. Editing one
 * building rebuilds only its tile. The selected building is drawn apart, so that dragging it is cheap.
 * Around the plaza, tiles use the facade kit (openings with depth, balconies, cornices, roofs).
 */
export const BuildingsLayer: React.FC = () => {
  const buildings = useProjectStore((s) => s.project.buildings);
  const areas = useProjectStore((s) => s.project.areas);
  const selection = useEditorStore((s) => s.selection);
  const hoverBuildingId = useEditorStore((s) => s.hoverBuildingId);
  const activeTool = useEditorStore((s) => s.activeTool);
  const groundAt = useWorldStore((s) => s.groundAt);
  const selectedId = selection?.kind === "building" ? selection.id : null;
  const previous = useRef(new Map<string, Building[]>());
  const previousDetailed = useRef(new Map<string, { chunk: Building[]; near: Building[] }>());
  const quality = useMemo(() => readQualitySettings(), []);
  const resolved = useMemo(() => resolveZones(ZONES, areas), [areas]);
  const detailZones = quality.detailedFacades ? resolved : undefined;
  const previousLandmarks = useRef<ZoneLandmark[]>([]);
  const landmarks = useMemo(() => {
    // Keep the Cathedral visible in old imported projects that lack the plaza area.
    const entries = [...PLAZA_BOLIVAR_ZONE.landmarks, ...resolved.flatMap(({ zone }) => zone.landmarks)];
    const next = [...new Map(entries.map((entry) => [entry.buildingId, entry])).values()];
    if (!sameItems(previousLandmarks.current, next)) previousLandmarks.current = next;
    return previousLandmarks.current;
  }, [resolved]);
  const enabledLandmarks = landmarks.map(({ buildingId }) =>
    buildings.some((building) => building.id === buildingId && !building.modelId) ? "1" : "0"
  ).join("");
  const [models, setModels] = useState<ReadonlyMap<string, {
    landmark: ZoneLandmark; object: THREE.Group; size: THREE.Vector3;
  }>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    const loaded = new Map<string, { landmark: ZoneLandmark; object: THREE.Group; size: THREE.Vector3 }>();
    setModels(new Map());
    landmarks.forEach((landmark, index) => {
      if (enabledLandmarks[index] !== "1") return;
      void loadBundledBuildingModel(IMPORT_URL + landmark.modelUrl, controller.signal)
        .then(({ object, size }) => {
          if (controller.signal.aborted) {
            disposeBuildingModel(object);
            return;
          }
          try {
            applySurfaceMaterials(object);
          } catch (error) {
            disposeBuildingModel(object);
            throw error;
          }
          loaded.set(landmark.buildingId, { landmark, object, size });
          setModels(new Map(loaded));
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) console.warn("Se conserva el exterior procedural de " + landmark.buildingId, error);
        });
    });
    return () => {
      controller.abort();
      loaded.forEach(({ object }) => disposeBuildingModel(object));
    };
  }, [landmarks, enabledLandmarks]);

  const loadedIds = useMemo(() => new Set(landmarks.filter(({ buildingId }, index) =>
    enabledLandmarks[index] === "1" && models.get(buildingId)?.landmark === landmarks[index]
  ).map(({ buildingId }) => buildingId)), [landmarks, enabledLandmarks, models]);
  const specZones = useMemo(() => resolved.map(({ zone }) => zone), [resolved]);
  const specOf = useCallback((id: string) => zoneBuildingSpec(id, specZones), [specZones]);
  // A building with the user's own facade or roof (4B) keeps the editable volume, which draws them.
  const levelOf = useCallback((building: Building) =>
    detailZones && !building.appearance?.materials ? zoneDetailLevel(building, detailZones, loadedIds) : 0,
  [detailZones, loadedIds]);

  // Sector buildings whose catalog model has loaded are drawn as models; until then, as blocks.
  const { dressings, loaded: dressingModels } = useModularDressings(buildings);
  const dressedIds = useMemo(() => new Set([...dressings].filter(([, s]) => dressingModels.has(dressingKey(s))).map(([id]) => id)),
    [dressings, dressingModels]);

  const plazaBuildings = useMemo(() => buildings.filter((building) =>
    building.id !== selectedId && !loadedIds.has(building.id) && !building.modelId &&
    getPlazaBuildingSpec(building.id) && levelOf(building) === 0
  ), [buildings, selectedId, loadedIds, levelOf]);

  const chunks = useMemo(() => {
    const next = groupByChunk(
      // The monument is drawn by `Landmarks` (a sculpture, not an extruded block).
      buildings.filter((b) => b.id !== selectedId && !b.modelId && !loadedIds.has(b.id) && !dressedIds.has(b.id) && !isBolivarMonument(b) && !getPlazaBuildingSpec(b.id) && levelOf(b) === 0),
      CHUNK_SIZE_M
    );
    // Tiles with the same contents keep their array, so that React.memo skips rebuilding them.
    for (const [key, chunk] of next) {
      const old = previous.current.get(key);
      if (old && old.length === chunk.length && old.every((b, i) => b === chunk[i])) next.set(key, old);
    }
    previous.current = next;
    return next;
  }, [buildings, selectedId, loadedIds, dressedIds, levelOf]);

  const detailedAll = useMemo(() => buildings.filter((b) => levelOf(b) > 0 && !dressedIds.has(b.id)), [buildings, levelOf, dressedIds]);
  const detailedChunks = useMemo(() => {
    const grouped = groupByChunk(detailedAll.filter((b) => b.id !== selectedId), DETAIL_CHUNK_M);
    const next = new Map<string, { chunk: Building[]; near: Building[] }>();
    for (const [key, chunk] of grouped) {
      const near = nearBuildings(chunk, buildings);
      const old = previousDetailed.current.get(key);
      next.set(key, {
        chunk: old && sameItems(old.chunk, chunk) ? old.chunk : chunk,
        near: old && sameItems(old.near, near) ? old.near : near,
      });
    }
    previousDetailed.current = next;
    return next;
  }, [detailedAll, buildings, selectedId]);

  const previousFoundations = useRef(new Map<string, Building[]>());
  const foundationChunks = useMemo(() => {
    const next = groupByChunk(
      buildings.filter((b) => b.id !== selectedId && !loadedIds.has(b.id) && hasFoundation(b)),
      CHUNK_SIZE_M
    );
    for (const [key, chunk] of next) {
      const old = previousFoundations.current.get(key);
      if (old && sameItems(old, chunk)) next.set(key, old);
    }
    previousFoundations.current = next;
    return next;
  }, [buildings, selectedId, loadedIds]);

  const dressedBuildings = useMemo(() => buildings.filter((b) => dressedIds.has(b.id)), [buildings, dressedIds]);
  const dressingKeyOf = useCallback((building: Building) => dressingKey(dressings.get(building.id)!), [dressings]);

  const selected = selectedId ? buildings.find((b) => b.id === selectedId) : undefined;
  const hovered =
    activeTool === "demolish" && hoverBuildingId ? buildings.find((b) => b.id === hoverBuildingId) : undefined;
  const radius = useMemo(() => detailDistance(), []);
  const focus = useEditorStore((s) => Number.isFinite(radius) ? s.cameraFocus : null);
  const inRange = (key: string, size: number, limit: number) => {
    if (!Number.isFinite(limit)) return true;
    const [i, j] = key.split(":").map(Number);
    const x = focus?.x ?? 0;
    const z = focus?.z ?? 0;
    const dx = Math.max(i * size - x, 0, x - (i + 1) * size);
    const dz = Math.max(j * size - z, 0, z - (j + 1) * size);
    return Math.hypot(dx, dz) <= limit;
  };
  const selectedNear = useMemo(() => (selected ? nearBuildings([selected], buildings) : []), [selected, buildings]);
  const hoveredNear = useMemo(() => (hovered ? nearBuildings([hovered], buildings) : []), [hovered, buildings]);

  return (
    <group name="buildings-layer">
      {[...chunks].filter(([key]) => inRange(key, CHUNK_SIZE_M, radius * 2)).map(([key, chunk]) => (
        <BuildingChunk key={key} buildings={chunk} groundAt={groundAt} />
      ))}
      {[...detailedChunks].filter(([key]) => inRange(key, DETAIL_CHUNK_M, radius * 2)).map(([key, { chunk, near }]) => (
        !inRange(key, DETAIL_CHUNK_M, radius) ?
        <BuildingChunk key={`simple-${key}`} buildings={chunk} groundAt={groundAt} /> :
        <DetailedChunk key={`detail-${key}`} buildings={chunk} near={near} groundAt={groundAt} levelOf={levelOf} specOf={specOf} />
      ))}
      {plazaBuildings.length > 0 && <BuildingChunk buildings={plazaBuildings} groundAt={groundAt} plaza />}
      {[...foundationChunks].filter(([key]) => inRange(key, CHUNK_SIZE_M, radius)).map(([key, chunk]) => (
        <FoundationChunk key={`foundation-${key}`} buildings={chunk} groundAt={groundAt} />
      ))}
      {selected && !loadedIds.has(selected.id) && hasFoundation(selected) && (
        <FoundationChunk key={`foundation-${selected.id}`} buildings={[selected]} groundAt={groundAt} />
      )}
      {[...loadedIds].map((id) => {
        const building = buildings.find((entry) => entry.id === id)!;
        const { landmark, object, size } = models.get(id)!;
        return <ModelBuilding key={id} building={building} bundledObject={object}
          bundledPlacement={landmarkPlacement(building, landmark.model, size)} />;
      })}
      <DressedBuildingInstances
        buildings={dressedBuildings}
        dressingKeyOf={dressingKeyOf}
        models={dressingModels}
        groundAt={groundAt}
        selectedId={selectedId}
        hoveredId={activeTool === "demolish" ? hoverBuildingId : null}
        thresholds={quality.lodPixels}
      />
      {selected && dressedIds.has(selected.id) && (
        <DressedBuilding key={`dressed-${selected.id}`} building={selected} model={dressingModels.get(dressingKeyOf(selected))!} />
      )}
      <ModelBuildingsLayer />
      {selected && !selected.modelId && !loadedIds.has(selected.id) && !dressedIds.has(selected.id) && !isBolivarMonument(selected) && (levelOf(selected) > 0
        ? <SelectedDetailedBuilding key={selected.id} building={selected} groundAt={groundAt} near={selectedNear} levelOf={levelOf} specOf={specOf} />
        : <SelectedBuilding key={selected.id} building={selected} groundAt={groundAt} />)}
      {hovered && !hovered.modelId && hovered.id !== selectedId && !loadedIds.has(hovered.id) && !dressedIds.has(hovered.id) && !isBolivarMonument(hovered) && (levelOf(hovered) > 0
        ? <HoveredDetailedBuilding key={`hover-${hovered.id}`} building={hovered} groundAt={groundAt} near={hoveredNear} levelOf={levelOf} specOf={specOf} />
        : <HoveredBuilding key={`hover-${hovered.id}`} building={hovered} groundAt={groundAt} />)}
    </group>
  );
};
