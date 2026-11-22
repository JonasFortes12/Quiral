import { assignHands, imageChirality, type RawFrame } from "./assign-hands";
import { extractSeries, movingMedian, summarize, thumbIndexDistance, type Series } from "./metrics";
import { handOrientation } from "./orientation";
import { PIPELINE_VERSION, SMOOTHING_HALF_WINDOW_MS } from "./pipeline-version";
import { assessQuality, type Quality } from "./quality";
import type { BodySide, Hand, MetricHandKey, MetricKey } from "./types";
import type { Point3D } from "./worker-protocol";

export type ComputeAnalysisOptions = {
  /** Declared in the user's profile, never inferred (FR-02/03). */
  dominantHand: BodySide;
  /** True if the analyzed image is horizontally mirrored. */
  mirrored: boolean;
  /** Sampling rate the frames were analyzed at. */
  fps: number;
  durationMs: number;
};

/** Client-side part of `AnalysisPayload` (REQUIREMENTS.md §8), without events (M1). */
export type AnalysisComputation = {
  pipelineVersion: string;
  quality: Quality;
  /** Median of the smoothed series (FR-35); null when the hand never yields a value. */
  summaries: Record<MetricHandKey, number | null>;
  /** Smoothed series at the analysis fps. */
  series: Record<MetricHandKey, Series>;
};

const METRICS: Record<MetricKey, (world: readonly Point3D[], chirality: BodySide) => number | null> =
  {
    hand_orientation: handOrientation,
    thumb_index_dist: (world) => thumbIndexDistance(world),
  };

const HANDS: readonly Hand[] = ["dominant", "non_dominant"];

/**
 * The whole on-device pipeline from worker frames to the analysis payload. The same
 * function runs for students and preceptors (FR-70), so both sides always share one
 * pipeline. Pure: frames must be in chronological order.
 *
 * Summaries are computed even when `quality.evaluable` is false; whoever submits or shows
 * them must check the gate (FR-36).
 */
export function computeAnalysis(
  rawFrames: readonly RawFrame[],
  options: ComputeAnalysisOptions,
): AnalysisComputation {
  const assigned = assignHands(rawFrames, options);
  const summaries = {} as Record<MetricHandKey, number | null>; // filled for every key below
  const series = {} as Record<MetricHandKey, Series>;

  for (const [metric, compute] of Object.entries(METRICS) as [MetricKey, (typeof METRICS)[MetricKey]][]) {
    for (const hand of HANDS) {
      const chirality = imageChirality(hand, options);
      const raw = extractSeries(assigned.frames, hand, (world) => compute(world, chirality));
      const smoothed = movingMedian(raw, SMOOTHING_HALF_WINDOW_MS);
      const key: MetricHandKey = `${metric}:${hand}`;
      series[key] = smoothed;
      summaries[key] = summarize(smoothed);
    }
  }

  return {
    pipelineVersion: PIPELINE_VERSION,
    quality: assessQuality(assigned, { fps: options.fps, durationMs: options.durationMs }),
    summaries,
    series,
  };
}
