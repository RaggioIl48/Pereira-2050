import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { scatterTrees } from "../domain/geometry/trees";
import { Vec2 } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { isAirportAirside } from "../domain/world/airport";

const TRUNK_COLOR = "#5c4033";
const FOLIAGE_COLOR = "#2d6a4f";
const DUMMY = new THREE.Object3D();

export const TreesLayer: React.FC = () => {
  const areas = useProjectStore((s) => s.project.areas);
  const buildings = useProjectStore((s) => s.project.buildings);
  const roads = useProjectStore((s) => s.project.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const isDragging = useEditorStore((s) => s.isDragging);
  const isCompleteCity = useProjectStore((s) => s.project.metadata.datasetId === "pereira-ampliada");

  // Scattering over the whole city takes tens of milliseconds, so a drag keeps the last
  // layout and the trees are placed again once the object is released.
  const lastTrees = useRef<Vec2[]>([]);
  const trees = useMemo(() => {
    if (!isDragging) {
      const scattered = scatterTrees(areas, buildings, roads, 42);
      lastTrees.current = isCompleteCity ? scattered.filter(p=>!isAirportAirside(p)) : scattered;
    }
    return lastTrees.current;
  }, [areas, buildings, roads, isDragging, isCompleteCity]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!trunkRef.current || !foliageRef.current || trees.length === 0) return;

    trees.forEach((p, i) => {
      const y = groundAt(p.x, p.z);

      // Trunk: height 2.2m, center at y + 1.1m
      DUMMY.position.set(p.x, y + 1.1, p.z);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(1, 1, 1);
      DUMMY.updateMatrix();
      trunkRef.current!.setMatrixAt(i, DUMMY.matrix);

      // Foliage: center at y + 3.0m
      DUMMY.position.set(p.x, y + 3.0, p.z);
      DUMMY.updateMatrix();
      foliageRef.current!.setMatrixAt(i, DUMMY.matrix);
    });

    trunkRef.current.instanceMatrix.needsUpdate = true;
    foliageRef.current.instanceMatrix.needsUpdate = true;
  }, [trees, groundAt]);

  if (trees.length === 0) return null;

  return (
    <group name="trees">
      {/* 1. Trunks */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        raycast={() => null}
        castShadow
      >
        <cylinderGeometry args={[0.25, 0.4, 2.2, 4]} />
        <meshLambertMaterial color={TRUNK_COLOR} />
      </instancedMesh>

      {/* 2. Foliage */}
      <instancedMesh
        ref={foliageRef}
        args={[undefined, undefined, trees.length]}
        raycast={() => null}
        castShadow
      >
        <coneGeometry args={[1.6, 3.2, 5]} />
        <meshLambertMaterial color={FOLIAGE_COLOR} />
      </instancedMesh>
    </group>
  );
};
