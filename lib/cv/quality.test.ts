import { describe, expect, it } from "vitest";
import type { AssignHandsResult } from "./assign-hands";
import { assessQuality } from "./quality";
import type { FrameResult, Hand } from "./types";

const CENTER = 0.5;
const EDGE = 0.02;

/** Hand entry with all 2D points at (x, 0.5). */
function h(hand: Hand, x = CENTER): FrameResult["hands"][number] {
  return { hand, img: Array.from({ length: 21 }, () => ({ x, y: 0.5 })), world: [], score: 0.9 };
}

/**
 * One frame per character, for each hand: "x" = detected at center, "e" = detected at the
 * edge, "." = missing. Both strings must have the same length.
 */
function recording(dominant: string, nonDominant: string, conflicts = 0): AssignHandsResult {
  const at = (c: string | undefined, hand: Hand) =>
    c === "x" ? [h(hand)] : c === "e" ? [h(hand, EDGE)] : [];
  const frames: FrameResult[] = [...dominant].map((c, i) => ({
    tMs: i * 83,
    hands: [...at(c, "dominant"), ...at(nonDominant[i], "non_dominant")],
  }));
  return { frames, stats: { conflicts, resolvedByTracking: conflicts, resolvedByScore: 0 } };
}

const meta = { fps: 12, durationMs: 1000 };

describe("assessQuality", () => {
  it("is evaluable with both hands in every frame", () => {
    const q = assessQuality(recording("xxxxxxxxxx", "xxxxxxxxxx", 2), meta);
    expect(q).toEqual({
      detectedRatio: 1,
      handDetectedRatio: { dominant: 1, non_dominant: 1 },
      labelConflicts: 2,
      fps: 12,
      durationMs: 1000,
      issues: [],
      evaluable: true,
    });
  });

  it("is evaluable at exactly 70% and not below (FR-36: < 70% fails)", () => {
    expect(assessQuality(recording("xxxxxxx...", "xxxxxxxxxx"), meta).evaluable).toBe(true);
    const below = assessQuality(recording("xxxxxx....", "xxxxxxxxxx"), meta);
    expect(below.evaluable).toBe(false);
    expect(below.detectedRatio).toBeCloseTo(0.6);
  });

  it("applies the gate per hand: the worse hand decides", () => {
    const q = assessQuality(recording("xxxxxxxxxx", "xxxxx....."), meta);
    expect(q.handDetectedRatio).toEqual({ dominant: 1, non_dominant: 0.5 });
    expect(q.detectedRatio).toBe(0.5);
    expect(q.evaluable).toBe(false);
  });

  it("reports hand_not_found when a hand never appears", () => {
    const q = assessQuality(recording("xxxxxxxxxx", ".........."), meta);
    expect(q.issues).toEqual(["hand_not_found"]);
  });

  it("reports hand_left_frame when the hand touches the edge next to a gap", () => {
    expect(assessQuality(recording("xxxe......", "xxxxxxxxxx"), meta).issues).toEqual([
      "hand_left_frame",
    ]);
    // Entering from the edge after a gap at the start counts too.
    expect(assessQuality(recording("......exxx", "xxxxxxxxxx"), meta).issues).toEqual([
      "hand_left_frame",
    ]);
  });

  it("reports hand_lost for gaps away from the edge", () => {
    expect(assessQuality(recording("xx......xx", "xxxxxxxxxx"), meta).issues).toEqual([
      "hand_lost",
    ]);
  });

  it("ranks causes by the number of missing frames they explain", () => {
    // Dominant: 8 frames lost at the center. Non-dominant: 5 frames after touching the edge.
    const q = assessQuality(recording("x........x", "xxxxe....."), meta);
    expect(q.issues).toEqual(["hand_lost", "hand_left_frame"]);
  });

  it("does not report issues for a hand that passes the gate", () => {
    const q = assessQuality(recording("x.xxxxxxxx", "xxxxxxxxxx"), meta);
    expect(q.evaluable).toBe(true);
    expect(q.issues).toEqual([]);
  });

  it("is not evaluable with no frames", () => {
    const q = assessQuality({ frames: [], stats: { conflicts: 0, resolvedByTracking: 0, resolvedByScore: 0 } }, meta);
    expect(q.evaluable).toBe(false);
    expect(q.issues).toEqual(["hand_not_found"]);
  });
});
