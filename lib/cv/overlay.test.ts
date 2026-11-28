import { describe, expect, it } from "vitest";
import { LM } from "./metrics";
import { contentRect, liveReadings, toCanvas } from "./overlay";
import type { FrameResult } from "./types";
import type { Point3D } from "./worker-protocol";

const rightHanded = { dominantHand: "right", mirrored: false } as const;

/** Right hand, palm away from the camera (palm down, top view): orientation ≈ 0°. */
function rightPalmDown(): Point3D[] {
  const pts: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[LM.INDEX_MCP] = { x: -0.03, y: -0.08, z: 0 };
  pts[LM.PINKY_MCP] = { x: 0.03, y: -0.07, z: 0 };
  pts[LM.MIDDLE_MCP] = { x: 0, y: -0.08, z: 0 };
  pts[LM.THUMB_TIP] = { x: -0.05, y: -0.1, z: 0 };
  pts[LM.INDEX_TIP] = { x: -0.03, y: -0.14, z: 0 };
  return pts;
}

describe("contentRect", () => {
  it("letterboxes a landscape video top and bottom", () => {
    expect(contentRect(300, 300, 1920, 1080)).toEqual({ x: 0, y: 65.625, w: 300, h: 168.75 });
  });
  it("pillarboxes a portrait video left and right", () => {
    const r = contentRect(335, 318, 1080, 1920);
    expect(r.w).toBeCloseTo(178.875);
    expect(r.h).toBe(318);
    expect(r.x).toBeCloseTo(78.06, 2);
    expect(r.y).toBe(0);
  });
});

describe("toCanvas", () => {
  const rect = { x: 10, y: 20, w: 100, h: 200 };
  it("scales normalized points into the content rect", () => {
    expect(toCanvas({ x: 0.25, y: 0.5 }, rect, false)).toEqual({ x: 35, y: 120 });
  });
  it("flips x when the video is shown mirrored", () => {
    expect(toCanvas({ x: 0.25, y: 0.5 }, rect, true)).toEqual({ x: 85, y: 120 });
  });
});

describe("liveReadings", () => {
  it("measures the hands present and marks the missing one as null", () => {
    const frame: FrameResult = {
      tMs: 0,
      hands: [{ hand: "dominant", img: [], world: rightPalmDown(), score: 0.9 }],
    };
    const r = liveReadings(frame, rightHanded);
    expect(r.dominant?.orientation).toBeCloseTo(0, 0);
    expect(Number.isFinite(r.dominant?.thumbIndex)).toBe(true);
    expect(r.non_dominant).toBeNull();
  });
  it("returns null for both hands on an empty frame", () => {
    expect(liveReadings({ tMs: 0, hands: [] }, rightHanded)).toEqual({
      dominant: null,
      non_dominant: null,
    });
  });
});
