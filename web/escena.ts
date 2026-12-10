import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

type Footprint = number[];
type Building = [height: number, landmark: number, footprint: Footprint];
type Road = [width: number, pedestrian: number, segments: number[]];
type Space = [style: number, footprint: Footprint];

export interface ZoneData {
  radius: number;
  step: number;
  heights: number[];
  buildings: Building[];
  roads: Road[];
  spaces: Space[];
}

const TILE_SIZE = 120;
const PALETTE = {
  sky: new THREE.Color("#dce5cb"),
  ground: new THREE.Color("#b8c399"),
  street: new THREE.Color("#61706b"),
  path: new THREE.Color("#a79e88"),
  plaza: new THREE.Color("#d5bd90"),
  park: new THREE.Color("#809e65"),
  landmark: new THREE.Color("#d0a36a"),
  wall: new THREE.Color("#ccbb9d"),
  roof: new THREE.Color("#ab9277"),
};

interface Tile {
  x: number;
  z: number;
  buildings: Building[];
  streets: [number, number, number, number, number, number][];
  mesh?: THREE.Mesh;
}

type Ground = (x: number, z: number) => number;

function terrainSampler({ radius, step, heights }: ZoneData): Ground {
  const size = 1 + 2 * radius / step;
  return (x, z) => {
    const u = THREE.MathUtils.clamp((x + radius) / step, 0, size - 1);
    const v = THREE.MathUtils.clamp((z + radius) / step, 0, size - 1);
    const col = Math.min(Math.floor(u), size - 2);
    const row = Math.min(Math.floor(v), size - 2);
    const offset = row * size + col;
    const dx = u - col;
    const dz = v - row;
    const a = heights[offset];
    const b = heights[offset + 1];
    const c = heights[offset + size];
    const d = heights[offset + size + 1];
    return dx + dz <= 1
      ? a + dx * (b - a) + dz * (c - a)
      : d + (1 - dx) * (c - d) + (1 - dz) * (b - d);
  };
}

function terrainMesh({ radius, heights, step, spaces }: ZoneData) {
  const map = document.createElement("canvas");
  map.width = map.height = 512;
  const paint = map.getContext("2d")!;
  paint.fillStyle = PALETTE.ground.getStyle();
  paint.fillRect(0, 0, map.width, map.height);
  const scale = map.width / (2 * radius);
  for (const [style, footprint] of spaces) {
    paint.beginPath();
    paint.moveTo((footprint[0] + radius) * scale, (footprint[1] + radius) * scale);
    for (let i = 2; i < footprint.length; i += 2) {
      paint.lineTo((footprint[i] + radius) * scale, (footprint[i + 1] + radius) * scale);
    }
    paint.closePath();
    paint.fillStyle = (style === 1 ? PALETTE.plaza : PALETTE.park).getStyle();
    paint.fill();
  }
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;

  const cells = 2 * radius / step;
  const geometry = new THREE.PlaneGeometry(2 * radius, 2 * radius, cells, cells);
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.getAttribute("position");
  for (let i = 0; i < points.count; ++i) points.setY(i, heights[i]);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture }));
}

function buildTiles(data: ZoneData): Tile[] {
  const tiles = new Map<string, Tile>();
  const tileAt = (x: number, z: number) => {
    const c = Math.floor((x + data.radius) / TILE_SIZE);
    const r = Math.floor((z + data.radius) / TILE_SIZE);
    const key = c + "," + r;
    let tile = tiles.get(key);
    if (!tile) {
      tile = { x: c * TILE_SIZE - data.radius, z: r * TILE_SIZE - data.radius, buildings: [], streets: [] };
      tiles.set(key, tile);
    }
    return tile;
  };

  const tileFor = (points: Footprint) => {
    let x = 0;
    let z = 0;
    for (let i = 0; i < points.length; i += 2) {
      x += points[i];
      z += points[i + 1];
    }
    return tileAt(2 * x / points.length, 2 * z / points.length);
  };

  for (const building of data.buildings) tileFor(building[2]).buildings.push(building);
  for (const [width, pedestrian, points] of data.roads) {
    for (let i = 0; i < points.length; i += 4) {
      const [x, z, endX, endZ] = points.slice(i, i + 4);
      const dx = endX - x;
      const dz = endZ - z;
      const segments = Math.ceil(Math.hypot(dx, dz) / 8);
      for (let n = 0; n < segments; ++n) {
        const t = n / segments;
        const u = (n + 1) / segments;
        const middle = (t + u) / 2;
        tileAt(x + middle * dx, z + middle * dz).streets.push([
          x + t * dx, z + t * dz, x + u * dx, z + u * dz, width, pedestrian,
        ]);
      }
    }
  }
  return [...tiles.values()];
}

function makeTile(tile: Tile, ground: Ground, material: THREE.Material) {
  const vertices: number[] = [];
  const colors: number[] = [];
  type Point3 = [number, number, number];
  function triangle(a: Point3, b: Point3, c: Point3, color: THREE.Color) {
    vertices.push(...a, ...b, ...c);
    for (let i = 0; i < 3; ++i) colors.push(color.r, color.g, color.b);
  }

  function quad(a: Point3, b: Point3, c: Point3, d: Point3, color: THREE.Color) {
    triangle(a, b, c, color);
    triangle(a, c, d, color);
  }

  function polygon(footprint: Footprint, y: (point: THREE.Vector2) => number, color: THREE.Color) {
    const outline: THREE.Vector2[] = [];
    for (let i = 0; i < footprint.length; i += 2) outline.push(new THREE.Vector2(footprint[i], footprint[i + 1]));
    const points = outline.map((p): Point3 => [p.x, y(p), p.y]);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      triangle(points[a], points[c], points[b], color);
    }
  }

  for (const [x, z, endX, endZ, width, pedestrian] of tile.streets) {
    const dx = endX - x;
    const dz = endZ - z;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    const halfWidth = width / 2;
    const sideX = -dz * halfWidth / length;
    const sideZ = dx * halfWidth / length;
    const surface = (x: number, z: number): Point3 => [x, ground(x, z) + 0.34, z];
    quad(
      surface(x - sideX, z - sideZ), surface(x + sideX, z + sideZ),
      surface(endX + sideX, endZ + sideZ), surface(endX - sideX, endZ - sideZ),
      pedestrian ? PALETTE.path : PALETTE.street,
    );
  }

  for (const [height, landmark, outline] of tile.buildings) {
    const groundHeights: number[] = [];
    for (let i = 0; i < outline.length; i += 2) groundHeights.push(ground(outline[i], outline[i + 1]));
    const top = Math.max(...groundHeights) + height;
    polygon(outline, () => top, landmark ? PALETTE.landmark : PALETTE.roof);
    for (let i = 0; i < outline.length; i += 2) {
      const j = (i + 2) % outline.length;
      const a: Point3 = [outline[i], groundHeights[i / 2] - 0.2, outline[i + 1]];
      const b: Point3 = [outline[j], groundHeights[j / 2] - 0.2, outline[j + 1]];
      quad(a, b, [b[0], top, b[2]], [a[0], top, a[2]], landmark ? PALETTE.landmark : PALETTE.wall);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function distanceFromTile(tile: Tile, { x, z }: THREE.Vector3) {
  const dx = Math.max(tile.x - x, 0, x - tile.x - TILE_SIZE);
  const dz = Math.max(tile.z - z, 0, z - tile.z - TILE_SIZE);
  return Math.hypot(dx, dz);
}

export function createScene(container: HTMLElement, data: ZoneData, onCount: (active: number, total: number) => void) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias: true });
  if (!context) throw new Error("WebGL 2 no está disponible. Activa la aceleración gráfica y vuelve a abrir la aplicación.");

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = PALETTE.sky;
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 1400);
  const ground = terrainSampler(data);
  const controls = new OrbitControls(camera, canvas);
  controls.screenSpacePanning = false;
  controls.minDistance = 45;
  controls.maxDistance = 640;
  controls.maxPolarAngle = Math.PI * 0.45;

  const sun = new THREE.DirectionalLight("#fff6dd", 2.15);
  sun.position.set(-85, 150, -60);
  scene.add(sun, new THREE.HemisphereLight("#f4f9de", "#7c8a63", 1.6));
  scene.add(terrainMesh(data));

  const tiles = buildTiles(data);
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
  let range = 240;
  let pixelRatio = 1;
  let frame = 0;

  function render() {
    frame = 0;
    let active = 0;
    for (const tile of tiles) {
      const distance = distanceFromTile(tile, controls.target);
      if (distance <= range) {
        if (!tile.mesh) {
          tile.mesh = makeTile(tile, ground, material);
          scene.add(tile.mesh);
        }
        active++;
      } else if (tile.mesh) {
        scene.remove(tile.mesh);
        tile.mesh.geometry.dispose();
        tile.mesh = undefined;
      }
    }
    onCount(active, tiles.length);
    renderer.render(scene, camera);
  }

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function onControlsChange() {
    const { x, y, z } = controls.target;
    const limit = data.radius - 12;
    const boundedX = THREE.MathUtils.clamp(x, -limit, limit);
    const boundedZ = THREE.MathUtils.clamp(z, -limit, limit);
    const height = ground(boundedX, boundedZ);
    camera.position.x += boundedX - x;
    camera.position.y += height - y;
    camera.position.z += boundedZ - z;
    controls.target.set(boundedX, height, boundedZ);
    requestRender();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(pixelRatio, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    requestRender();
  }

  function reset() {
    const y = ground(0, 0);
    controls.target.set(0, y, 0);
    camera.position.set(132, 192 + y, 158);
    controls.update();
    requestRender();
  }

  controls.addEventListener("change", onControlsChange);
  canvas.addEventListener("webglcontextrestored", requestRender);
  new ResizeObserver(resize).observe(container);
  reset();
  resize();

  return {
    reset,
    setSettings(newRange: number, maxPixelRatio: number) {
      range = newRange;
      pixelRatio = maxPixelRatio;
      resize();
    },
  };
}
