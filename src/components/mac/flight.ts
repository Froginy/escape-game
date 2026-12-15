/*
 * Poses of the 3D laptop for its flight: from the table of the photo to the
 * middle of the screen. The 3D camera is the panorama's camera (same pitch,
 * same field of view), so a laptop put where the photo's screen is covers
 * the one of the photo exactly.
 */
import {
  Euler,
  MathUtils,
  Matrix3,
  Matrix4,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import type { Point, ScreenOrigin } from "@/game/screen-origin";
import { DISPLAY, DISPLAY_FRAME, HINGE } from "./MacBook";

export type Pose = { position: Vector3; quaternion: Quaternion; lid: number };

export const OPEN_ANGLE = MathUtils.degToRad(108);
const UP = new Vector3(0, 1, 0);

/** Point of the lid's frame → laptop frame, lid opened by `angle`. */
export function lidPoint(angle: number, x: number, y: number, z: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return new Vector3(x, y * cos + z * sin, -y * sin + z * cos).add(
    new Vector3(0, HINGE.y, HINGE.z),
  );
}

/** Puts the camera where the panorama's is: origin, same pitch and fov. */
export function placeCamera(camera: PerspectiveCamera, origin: ScreenOrigin) {
  camera.position.set(0, 0, 0);
  camera.rotation.set(MathUtils.degToRad(origin.pitch), 0, 0, "YXZ");
  camera.fov = origin.vFov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** No photo screen known: a small laptop low in the middle of the view. */
export function fallbackOrigin(width: number, height: number): ScreenOrigin {
  const at = (x: number, y: number) => ({ x: x * width, y: y * height });
  return {
    corners: [at(0.45, 0.8), at(0.55, 0.8), at(0.555, 0.87), at(0.445, 0.87)],
    vFov: 60,
    pitch: -15,
  };
}

/**
 * Laptop over the photo's screen. The 4 corners are seen along 4 rays; the
 * depths that make them a flat rectangle of the right width give the screen
 * in 3D, then the laptop is set flat (turned around the vertical only) with
 * its lid at the angle of that screen.
 */
export function tablePose(
  camera: PerspectiveCamera,
  corners: [Point, Point, Point, Point],
  width: number,
  height: number,
): Pose | null {
  const rays = corners.map((p) =>
    new Vector3((p.x / width) * 2 - 1, 1 - (p.y / height) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize(),
  );
  const [r0, r1, r2, r3] = rays;
  // Parallelogram: P0 + P2 = P1 + P3, with P0 at depth 1.
  const m = new Matrix3().set(
    r1.x,
    -r2.x,
    r3.x,
    r1.y,
    -r2.y,
    r3.y,
    r1.z,
    -r2.z,
    r3.z,
  );
  if (Math.abs(m.determinant()) < 1e-9) return null;
  const depth = r0.clone().applyMatrix3(m.invert());
  if (depth.x <= 0 || depth.y <= 0 || depth.z <= 0) return null;
  const points = [
    r0.clone(),
    r1.clone().multiplyScalar(depth.x),
    r2.clone().multiplyScalar(depth.y),
    r3.clone().multiplyScalar(depth.z),
  ];
  const across =
    (points[0].distanceTo(points[1]) + points[3].distanceTo(points[2])) / 2;
  for (const p of points) {
    p.multiplyScalar(DISPLAY.width / across).add(camera.position);
  }

  const x = points[1].clone().sub(points[0]).add(points[2]).sub(points[3]);
  const down = points[3].clone().sub(points[0]).add(points[2]).sub(points[1]);
  x.y = 0;
  x.normalize();
  down.normalize();
  const front = new Vector3(-x.z, 0, x.x);
  const lid = MathUtils.clamp(
    Math.atan2(-down.y, -down.dot(front)),
    MathUtils.degToRad(70),
    MathUtils.degToRad(125),
  );
  const quaternion = new Quaternion().setFromEuler(
    new Euler(0, Math.atan2(-x.z, x.x), 0),
  );
  const center = points
    .reduce((sum, p) => sum.add(p), new Vector3())
    .multiplyScalar(1 / 4);
  const local = lidPoint(
    lid,
    0,
    DISPLAY_FRAME.y,
    (DISPLAY_FRAME.top + DISPLAY_FRAME.bottom) / 2,
  ).applyQuaternion(quaternion);
  return { position: center.sub(local), quaternion, lid };
}

/**
 * Laptop in front of the camera, its display square to the view and as big
 * as the window allows (`fill` = share of the height, room seen around).
 */
export function frontPose(camera: PerspectiveCamera, fill = 0.84): Pose {
  const zMid = (DISPLAY_FRAME.top + DISPLAY_FRAME.bottom) / 2;
  const center = lidPoint(OPEN_ANGLE, 0, DISPLAY_FRAME.y, zMid);
  const normal = new Vector3(0, -Math.cos(OPEN_ANGLE), Math.sin(OPEN_ANGLE));
  const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
  const w = DISPLAY.width + 0.12;
  const h = DISPLAY.height + 0.12;
  const distance = Math.max(h / 2 / tan, w / 2 / (tan * camera.aspect)) / fill;
  // The camera as seen from the laptop, then the laptop as seen from the
  // camera: laptop = camera · (camera in the laptop's frame)⁻¹.
  const eye = center.clone().addScaledVector(normal, distance);
  const local = new Matrix4().lookAt(eye, center, UP).setPosition(eye);
  camera.updateMatrixWorld();
  const world = camera.matrixWorld.clone().multiply(local.invert());
  const position = new Vector3();
  const quaternion = new Quaternion();
  world.decompose(position, quaternion, new Vector3());
  return { position, quaternion, lid: OPEN_ANGLE };
}

/** Between the two poses, `t` ∈ [0, 1], with a little lift on the way. */
export function blend(from: Pose, to: Pose, t: number, out: Pose) {
  out.position.lerpVectors(from.position, to.position, t);
  const lift = from.position.distanceTo(to.position) * 0.12;
  out.position.addScaledVector(UP, Math.sin(Math.PI * t) * lift);
  out.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t);
  out.lid = MathUtils.lerp(from.lid, to.lid, t);
  return out;
}
