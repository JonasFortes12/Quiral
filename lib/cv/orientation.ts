import { LM } from "./metrics";
import type { BodySide } from "./types";
import type { Point3D } from "./worker-protocol";

/**
 * Camera viewing axis in MediaPipe world coordinates (z grows away from the camera).
 * The sign is an assumption to calibrate on device (AGENTS.md task 2): if palm-down reads
 * ≈180° instead of ≈0°, flip it to (0, 0, −1).
 */
export const CAMERA_AXIS: Point3D = { x: 0, y: 0, z: 1 };

/**
 * |(lm5 − lm0) × (lm17 − lm0)| below this (m²) means a degenerate palm (collinear points):
 * the normal has no reliable direction. Real palms give ≈ 3e-3 m².
 */
const MIN_PALM_NORMAL_M2 = 1e-6;

/**
 * Hand orientation (pronation/supination): angle in degrees (0–180) between the palm
 * normal and the camera axis. ≈180° palm facing the camera, ≈0° palm facing away,
 * ≈90° edge-on. Invariant to in-plane rotation.
 *
 * `chirality` is the side the hand looks like in the analyzed image (see `imageChirality`):
 * the normal is flipped for a left-looking hand so both hands share one convention.
 * Uses world landmarks (meters). Returns null for missing landmarks or a degenerate palm.
 */
export function handOrientation(world: readonly Point3D[], chirality: BodySide): number | null {
  const wrist = world[LM.WRIST];
  const indexMcp = world[LM.INDEX_MCP];
  const pinkyMcp = world[LM.PINKY_MCP];
  if (!wrist || !indexMcp || !pinkyMcp) return null;

  const n = cross(sub(indexMcp, wrist), sub(pinkyMcp, wrist));
  const norm = Math.hypot(n.x, n.y, n.z);
  if (norm < MIN_PALM_NORMAL_M2) return null;

  const sign = chirality === "left" ? -1 : 1;
  const cos = (sign * (n.x * CAMERA_AXIS.x + n.y * CAMERA_AXIS.y + n.z * CAMERA_AXIS.z)) / norm;
  // Clamp: rounding can push |cos| slightly above 1 and make acos return NaN.
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

function sub(p: Point3D, q: Point3D): Point3D {
  return { x: p.x - q.x, y: p.y - q.y, z: p.z - q.z };
}

function cross(a: Point3D, b: Point3D): Point3D {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
