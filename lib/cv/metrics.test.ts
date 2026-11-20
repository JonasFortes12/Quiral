import { describe, expect, it } from "vitest";
import {
  LM,
  extractSeries,
  median,
  movingMedian,
  summarize,
  thumbIndexDistance,
  type Series,
} from "./metrics";
import type { FrameResult } from "./types";
import type { Point3D } from "./worker-protocol";

/**
 * Synthetic world landmarks: palm size 0.1 m (wrist at origin, middle MCP 10 cm up),
 * thumb and index tips `gapM` meters apart. Other points sit at the origin.
 */
function worldHand(gapM: number): Point3D[] {
  const pts: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[LM.MIDDLE_MCP] = { x: 0, y: 0.1, z: 0 };
  pts[LM.THUMB_TIP] = { x: 0.03, y: 0.05, z: 0 };
  pts[LM.INDEX_TIP] = { x: 0.03, y: 0.05 + gapM, z: 0 };
  return pts;
}

describe("thumbIndexDistance", () => {
  it("normalizes the tip distance by palm size", () => {
    expect(thumbIndexDistance(worldHand(0.04))).toBeCloseTo(0.4);
  });

  it("is ~0 when thumb and index tips touch (pinch)", () => {
    expect(thumbIndexDistance(worldHand(0))).toBeCloseTo(0);
  });

  it("does not depend on hand scale (closer or farther from the camera)", () => {
    const scaled = worldHand(0.04).map(({ x, y, z }) => ({ x: 2 * x, y: 2 * y, z: 2 * z }));
    expect(thumbIndexDistance(scaled)).toBeCloseTo(0.4);
  });

  it("measures in 3D, not only in the image plane", () => {
    const pts = worldHand(0);
    pts[LM.INDEX_TIP] = { x: 0.03, y: 0.05, z: 0.03 }; // 3 cm apart in depth only
    expect(thumbIndexDistance(pts)).toBeCloseTo(0.3);
  });

  it("returns null for a degenerate palm or missing landmarks", () => {
    const flat = worldHand(0.04);
    flat[LM.MIDDLE_MCP] = { x: 0, y: 0, z: 0 };
    expect(thumbIndexDistance(flat)).toBeNull();
    expect(thumbIndexDistance(worldHand(0.04).slice(0, 5))).toBeNull();
  });
});

describe("extractSeries", () => {
  const frames: FrameResult[] = [
    { tMs: 0, hands: [{ hand: "dominant", img: [], world: worldHand(0.02), score: 1 }] },
    { tMs: 83, hands: [] },
    {
      tMs: 167,
      hands: [
        { hand: "dominant", img: [], world: worldHand(0.04), score: 1 },
        { hand: "non_dominant", img: [], world: worldHand(0.08), score: 1 },
      ],
    },
  ];

  it("keeps only the requested hand and leaves gaps where it is missing", () => {
    const series = extractSeries(frames, "dominant", thumbIndexDistance);
    expect(series.map(([t]) => t)).toEqual([0, 167]);
    expect(series[1]?.[1]).toBeCloseTo(0.4);
    expect(extractSeries(frames, "non_dominant", thumbIndexDistance)).toHaveLength(1);
  });

  it("skips frames where the metric is undefined", () => {
    const series = extractSeries(frames, "dominant", () => null);
    expect(series).toEqual([]);
  });
});

/** Series sampled every 83 ms (≈12 fps). */
function at12fps(values: number[]): Series {
  return values.map((v, i) => [Math.round((i * 1000) / 12), v]);
}

describe("movingMedian", () => {
  it("removes an isolated spike", () => {
    const smoothed = movingMedian(at12fps([1, 1, 9, 1, 1]), 200);
    expect(smoothed.map(([, v]) => v)).toEqual([1, 1, 1, 1, 1]);
  });

  it("preserves a real step change", () => {
    const smoothed = movingMedian(at12fps([1, 1, 1, 1, 5, 5, 5, 5]), 200);
    expect(smoothed.map(([, v]) => v)).toEqual([1, 1, 1, 1, 5, 5, 5, 5]);
  });

  it("does not mix samples across a gap longer than the window", () => {
    const series: Series = [
      [0, 1],
      [83, 1],
      [2000, 9],
      [2083, 9],
    ];
    expect(movingMedian(series, 200).map(([, v]) => v)).toEqual([1, 1, 9, 9]);
  });

  it("keeps timestamps and length, and handles empty input", () => {
    const series = at12fps([3, 1, 2]);
    expect(movingMedian(series, 200).map(([t]) => t)).toEqual(series.map(([t]) => t));
    expect(movingMedian([], 200)).toEqual([]);
  });
});

describe("median / summarize", () => {
  it("handles odd, even and empty inputs", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("does not mutate the input", () => {
    const values = [3, 1, 2];
    median(values);
    expect(values).toEqual([3, 1, 2]);
  });

  it("summarizes a series by the median of its values", () => {
    expect(summarize(at12fps([0.2, 0.4, 0.3]))).toBeCloseTo(0.3);
    expect(summarize([])).toBeNull();
  });
});
