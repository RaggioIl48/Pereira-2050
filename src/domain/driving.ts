import type { Road, Vec2 } from "./types";

// Free driving (4D): a kinematic bicycle model, enough to drive the city's streets. Heading is the
// rotation about +Y; the car faces (sin h, cos h), the +Z convention of the vehicle models.

export interface CarState { x: number; z: number; y: number; heading: number; speed: number }
/** throttle and steer in −1..1; steer > 0 turns left. */
export interface DriveInput { throttle: number; steer: number; brake: boolean }
export interface DriveWorld {
  collides(x: number, z: number): boolean;
  surfaceHeight(x: number, z: number, currentY: number): number;
}

export const CAR = {
  maxSpeed: 22, // m/s, about 80 km/h
  maxReverse: 6,
  acceleration: 4.5,
  brakeDeceleration: 9,
  rollingDrag: 0.8,
  wheelBase: 2.6,
  maxSteerRad: 0.55,
  /** Distance from the car's centre to its front bumper. */
  noseM: 2.2,
} as const;

export function stepCar(car: CarState, input: DriveInput, dt: number, world: DriveWorld): CarState {
  let speed = car.speed;
  if (input.brake) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - CAR.brakeDeceleration * dt);
  else if (input.throttle !== 0) {
    // Pressing against the motion brakes first, then drives the other way.
    const against = speed !== 0 && Math.sign(input.throttle) !== Math.sign(speed);
    speed += input.throttle * (against ? CAR.brakeDeceleration : CAR.acceleration) * dt;
  } else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - CAR.rollingDrag * dt);
  speed = Math.max(-CAR.maxReverse, Math.min(CAR.maxSpeed, speed));

  const yawRate = (speed / CAR.wheelBase) * Math.tan(input.steer * CAR.maxSteerRad);
  const heading = car.heading + yawRate * dt;
  const x = car.x + Math.sin(heading) * speed * dt;
  const z = car.z + Math.cos(heading) * speed * dt;
  // The bumper hitting a wall stops the car where it was.
  const direction = Math.sign(speed) || 1;
  if (world.collides(x + Math.sin(heading) * CAR.noseM * direction, z + Math.cos(heading) * CAR.noseM * direction)) {
    return { ...car, heading, speed: 0 };
  }
  const y = world.surfaceHeight(x, z, car.y);
  return { x, z, y: car.y + (y - car.y) * Math.min(1, dt * 10), heading, speed };
}

export type DriveCamera = "chase" | "cabin" | "aerial";
export const DRIVE_CAMERAS: readonly DriveCamera[] = ["chase", "cabin", "aerial"];
export const DRIVE_CAMERA_LABELS: Record<DriveCamera, string> = { chase: "Persecución", cabin: "Cabina", aerial: "Aérea" };

/** Lateral offset of the driver's eyes from the car's centre line. */
export const DRIVER_SEAT_M = 0.36;

/** Camera position and look-at point for each vehicle camera. */
export function driveCameraPose(car: CarState, mode: DriveCamera): { position: [number, number, number]; target: [number, number, number] } {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  if (mode === "cabin") {
    // The driver's seat is on the car's local +X (the vehicle library's driver side): (cos h, −sin h).
    const sx = Math.cos(car.heading) * DRIVER_SEAT_M, sz = -Math.sin(car.heading) * DRIVER_SEAT_M;
    return {
      position: [car.x + fx * 0.3 + sx, car.y + 1.25, car.z + fz * 0.3 + sz],
      target: [car.x + fx * 20 + sx, car.y + 1.1, car.z + fz * 20 + sz],
    };
  }
  if (mode === "aerial") {
    return { position: [car.x - fx * 18, car.y + 30, car.z - fz * 18], target: [car.x + fx * 6, car.y, car.z + fz * 6] };
  }
  return { position: [car.x - fx * 9, car.y + 3.6, car.z - fz * 9], target: [car.x + fx * 6, car.y + 1.2, car.z + fz * 6] };
}

export interface DrivingStart {
  x: number;
  z: number;
  heading: number;
  roadId?: string;
  bridge?: boolean;
}

/** Where a car starts near `focus`: on the closest street centre line, heading along it. */
export function drivingStartNear(roads: readonly Road[], focus: Vec2, reachM = 150): DrivingStart | undefined {
  let best: DrivingStart | undefined;
  let bestDistance = reachM;
  for (const road of roads) {
    if (road.type === "peatonal" || road.tunnel) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
      if (lengthSq < 1) continue;
      const t = Math.max(0, Math.min(1, ((focus.x - a.x) * dx + (focus.z - a.z) * dz) / lengthSq));
      const x = a.x + dx * t, z = a.z + dz * t;
      const d = Math.hypot(x - focus.x, z - focus.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = road.bridge
          ? { x, z, heading: Math.atan2(dx, dz), roadId: road.id, bridge: true }
          : { x, z, heading: Math.atan2(dx, dz) };
      }
    }
  }
  return best;
}
