import { describe, expect, it } from "vitest";
import type { RawFrame } from "./assign-hands";
import { computeAnalysis } from "./compute-analysis";
import { LM } from "./metrics";
import { PIPELINE_VERSION } from "./pipeline-version";
import type { MediaPipeHandedness, Point3D, RawHand } from "./worker-protocol";

/**
 * Synthetic right hand, palm facing the camera (180°), palm size 0.1 m, thumb and index
 * tips `gapM` apart (thumb–index distance = gapM / 0.1). World axes: x right, y down.
 */
function rightHandWorld(gapM: number): Point3D[] {
  const pts: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[LM.INDEX_MCP] = { x: 0.03, y: -0.08, z: 0 };
  pts[LM.MIDDLE_MCP] = { x: 0, y: -0.1, z: 0 };
  pts[LM.PINKY_MCP] = { x: -0.03, y: -0.07, z: 0 };
  pts[LM.THUMB_TIP] = { x: 0.05, y: -0.05, z: 0 };
  pts[LM.INDEX_TIP] = { x: 0.05, y: -0.05 - gapM, z: 0 };
  return pts;
}

/** Turns the palm away from the camera by `deg` (rotation about the vertical axis). */
function turn(pts: Point3D[], deg: number): Point3D[] {
  const r = (deg * Math.PI) / 180;
  return pts.map((p) => ({
    x: p.x * Math.cos(r) + p.z * Math.sin(r),
    y: p.y,
    z: -p.x * Math.sin(r) + p.z * Math.cos(r),
  }));
}

const mirrorWorld = (pts: Point3D[]) => pts.map((p) => ({ ...p, x: -p.x }));

function rawHand(label: MediaPipeHandedness, imgX: number, world: Point3D[]): RawHand {
  return {
    handedness: label,
    handednessScore: 0.9,
    img: Array.from({ length: 21 }, () => ({ x: imgX, y: 0.5 })),
    world,
  };
}

/**
 * A right-handed subject, not mirrored: right hand at 120° with thumb–index 0.4 (image
 * left, the subject faces the camera); left hand at 180° with thumb–index 0.8.
 */
function scene(): RawHand[] {
  return [
    rawHand("Right", 0.3, turn(rightHandWorld(0.04), 60)),
    rawHand("Left", 0.7, mirrorWorld(rightHandWorld(0.08))),
  ];
}

/** The same scene in a horizontally mirrored image: labels swap, x flips. */
function mirroredScene(): RawHand[] {
  return scene().map((h) => ({
    ...h,
    handedness: h.handedness === "Left" ? "Right" : "Left",
    img: h.img.map((p) => ({ ...p, x: 1 - p.x })),
    world: mirrorWorld(h.world),
  }));
}

const frames = (hands: () => RawHand[], n = 12): RawFrame[] =>
  Array.from({ length: n }, (_, i) => ({ timestampMs: i * 83, hands: hands() }));

const base = { dominantHand: "right", mirrored: false, fps: 12, durationMs: 1000 } as const;

describe("computeAnalysis", () => {
  it("summarizes every metric for both hands", () => {
    const result = computeAnalysis(frames(scene), base);
    expect(result.pipelineVersion).toBe(PIPELINE_VERSION);
    expect(result.quality.evaluable).toBe(true);
    expect(result.summaries["hand_orientation:dominant"]).toBeCloseTo(120);
    expect(result.summaries["hand_orientation:non_dominant"]).toBeCloseTo(180);
    expect(result.summaries["thumb_index_dist:dominant"]).toBeCloseTo(0.4);
    expect(result.summaries["thumb_index_dist:non_dominant"]).toBeCloseTo(0.8);
    expect(result.series["thumb_index_dist:dominant"]).toHaveLength(12);
  });

  it("maps the left hand to dominant for a left-handed user", () => {
    const result = computeAnalysis(frames(scene), { ...base, dominantHand: "left" });
    expect(result.summaries["hand_orientation:dominant"]).toBeCloseTo(180);
    expect(result.summaries["thumb_index_dist:dominant"]).toBeCloseTo(0.8);
  });

  it("gives the same result for a mirrored recording of the same scene", () => {
    const plain = computeAnalysis(frames(scene), base);
    const mirrored = computeAnalysis(frames(mirroredScene), { ...base, mirrored: true });
    for (const [key, value] of Object.entries(plain.summaries)) {
      expect(mirrored.summaries[key as keyof typeof plain.summaries]).toBeCloseTo(value!);
    }
  });

  it("returns null summaries and fails the gate when a hand is missing", () => {
    const onlyRight = () => scene().slice(0, 1);
    const result = computeAnalysis(frames(onlyRight), base);
    expect(result.summaries["hand_orientation:non_dominant"]).toBeNull();
    expect(result.series["hand_orientation:non_dominant"]).toEqual([]);
    expect(result.quality.evaluable).toBe(false);
    expect(result.quality.issues).toEqual(["hand_not_found"]);
  });
});
