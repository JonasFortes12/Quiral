import { describe, expect, it } from "vitest";
import { LM } from "./metrics";
import { handOrientation } from "./orientation";
import type { Point3D } from "./worker-protocol";

/**
 * Synthetic right hand, palm facing the camera, fingers up (world axes: x right, y down,
 * z away from the camera). Seen from the front, the index side is on the image right.
 */
function rightPalmToCamera(): Point3D[] {
  const pts: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[LM.INDEX_MCP] = { x: 0.03, y: -0.08, z: 0 };
  pts[LM.PINKY_MCP] = { x: -0.03, y: -0.07, z: 0 };
  return pts;
}

const map = (pts: Point3D[], f: (p: Point3D) => Point3D) => pts.map(f);

/** Rotation about the vertical (y) axis: turns the palm toward / away from the camera. */
const rotY = (deg: number) => (p: Point3D) => {
  const r = (deg * Math.PI) / 180;
  return { x: p.x * Math.cos(r) + p.z * Math.sin(r), y: p.y, z: -p.x * Math.sin(r) + p.z * Math.cos(r) };
};

/** Rotation about the camera axis (z): in-plane rotation of the hand in the image. */
const rotZ = (deg: number) => (p: Point3D) => {
  const r = (deg * Math.PI) / 180;
  return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r), z: p.z };
};

const mirrorX = (p: Point3D) => ({ x: -p.x, y: p.y, z: p.z });

describe("handOrientation", () => {
  it("is ≈180° with the palm facing the camera", () => {
    expect(handOrientation(rightPalmToCamera(), "right")).toBeCloseTo(180);
  });

  it("is ≈0° with the palm facing away from the camera", () => {
    expect(handOrientation(map(rightPalmToCamera(), rotY(180)), "right")).toBeCloseTo(0);
  });

  it("is ≈90° edge-on", () => {
    expect(handOrientation(map(rightPalmToCamera(), rotY(90)), "right")).toBeCloseTo(90);
  });

  it("follows intermediate rotations (180° − θ)", () => {
    for (const deg of [30, 60, 135]) {
      expect(handOrientation(map(rightPalmToCamera(), rotY(deg)), "right")).toBeCloseTo(180 - deg);
    }
  });

  it("is invariant to in-plane rotation", () => {
    const tilted = map(rightPalmToCamera(), rotY(40));
    for (const deg of [15, 90, 200]) {
      expect(handOrientation(map(tilted, rotZ(deg)), "right")).toBeCloseTo(140);
    }
  });

  it("gives a mirrored (left) hand with left chirality the same angle as the right hand", () => {
    const right = map(rightPalmToCamera(), rotY(50));
    const left = map(right, mirrorX);
    expect(handOrientation(left, "left")).toBeCloseTo(handOrientation(right, "right")!);
    // Wrong chirality inverts the reading: that is why chirality is required.
    expect(handOrientation(left, "right")).toBeCloseTo(180 - handOrientation(right, "right")!);
  });

  it("returns null for missing landmarks or a degenerate palm", () => {
    expect(handOrientation(rightPalmToCamera().slice(0, 10), "right")).toBeNull();
    const collinear = rightPalmToCamera();
    collinear[LM.PINKY_MCP] = { x: 0.015, y: -0.04, z: 0 }; // on the wrist→index line
    expect(handOrientation(collinear, "right")).toBeNull();
  });
});
