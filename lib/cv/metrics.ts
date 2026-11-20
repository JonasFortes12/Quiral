import type { FrameResult, Hand } from "./types";
import type { Point3D } from "./worker-protocol";

/** One sample of a metric time series: [timestamp in ms, value]. Matches AnalysisPayload.series. */
export type SeriesPoint = [tMs: number, value: number];
export type Series = SeriesPoint[];

// MediaPipe hand landmark indices.
export const LM = {
  WRIST: 0,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  PINKY_MCP: 17,
} as const;

/** Palm sizes below this (meters) are treated as a degenerate detection. */
const MIN_PALM_SIZE_M = 1e-4;

/**
 * Thumb–index distance normalized by palm size: |lm4 − lm8| / |lm9 − lm0|.
 * Unitless, so it needs no mm calibration and does not depend on distance to the camera.
 * Uses world landmarks (3D) to reduce perspective effects. Returns null when undefined.
 */
export function thumbIndexDistance(world: readonly Point3D[]): number | null {
  const thumbTip = world[LM.THUMB_TIP];
  const indexTip = world[LM.INDEX_TIP];
  const wrist = world[LM.WRIST];
  const middleMcp = world[LM.MIDDLE_MCP];
  if (!thumbTip || !indexTip || !wrist || !middleMcp) return null;
  const palm = distance(middleMcp, wrist);
  if (palm < MIN_PALM_SIZE_M) return null;
  return distance(thumbTip, indexTip) / palm;
}

/** Builds the raw series of `compute` for one hand. Frames without that hand leave a gap. */
export function extractSeries(
  frames: readonly FrameResult[],
  hand: Hand,
  compute: (world: readonly Point3D[]) => number | null,
): Series {
  const series: Series = [];
  for (const frame of frames) {
    const h = frame.hands.find((candidate) => candidate.hand === hand);
    if (!h) continue;
    const value = compute(h.world);
    if (value !== null && Number.isFinite(value)) series.push([frame.tMs, value]);
  }
  return series;
}

/**
 * Moving median over a time window (not a sample count): each output point is the median
 * of all samples within ±halfWindowMs. Time-based so gaps (hand lost) never mix distant
 * samples. Robust to isolated spikes from detection noise, and preserves real steps.
 */
export function movingMedian(series: readonly SeriesPoint[], halfWindowMs: number): Series {
  const out: Series = [];
  let start = 0;
  let end = 0; // window is series[start, end)
  for (const [t] of series) {
    while (start < series.length && series[start]![0] < t - halfWindowMs) start++;
    while (end < series.length && series[end]![0] <= t + halfWindowMs) end++;
    const window = series.slice(start, end).map(([, v]) => v);
    // The window always contains the current sample, so the median exists.
    out.push([t, median(window)!]);
  }
  return out;
}

/** Median of a list of numbers; null when empty. Does not mutate the input. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Summary value of a criterion: median of the smoothed series (FR-35). */
export function summarize(smoothed: readonly SeriesPoint[]): number | null {
  return median(smoothed.map(([, v]) => v));
}

function distance(p: Point3D, q: Point3D): number {
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
}
