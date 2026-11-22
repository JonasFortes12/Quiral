import type { AssignHandsResult } from "./assign-hands";
import { MIN_DETECTED_RATIO } from "./pipeline-version";
import type { FrameResult, Hand } from "./types";
import type { Point2D } from "./worker-protocol";

/** Retake causes. UI tips for each code live in `lib/strings.ts`. */
export const QUALITY_ISSUES = ["hand_not_found", "hand_left_frame", "hand_lost"] as const;
export type QualityIssue = (typeof QUALITY_ISSUES)[number];

export type Quality = {
  /** Detection ratio of the worse-detected hand: the value the gate applies to. */
  detectedRatio: number;
  handDetectedRatio: Record<Hand, number>;
  labelConflicts: number;
  fps: number;
  durationMs: number;
  /** Causes for hands below the gate, main cause first. Empty when evaluable. */
  issues: QualityIssue[];
  evaluable: boolean;
};

/**
 * A hand with any 2D landmark this close to the image border (normalized units) is treated
 * as touching the edge: a detection gap next to it means the hand left the frame.
 */
const EDGE_MARGIN = 0.05;

type HandEntry = FrameResult["hands"][number];

/**
 * Quality check of a whole recording (FR-36, US-D2). Pure function.
 *
 * Every criterion is per hand, so the gate applies to each hand: not evaluable if either
 * is detected in fewer than MIN_DETECTED_RATIO of the frames. For a failing hand, missing
 * frames are attributed to a cause, and causes are ranked by how many frames they explain.
 */
export function assessQuality(
  assigned: AssignHandsResult,
  { fps, durationMs }: { fps: number; durationMs: number },
): Quality {
  const missing: Record<QualityIssue, number> = {
    hand_not_found: 0,
    hand_left_frame: 0,
    hand_lost: 0,
  };
  const ratioOf = (hand: Hand): number => {
    const present = assigned.frames.map((f) => f.hands.find((h) => h.hand === hand));
    const ratio = present.length ? present.filter(Boolean).length / present.length : 0;
    if (ratio < MIN_DETECTED_RATIO) attributeGaps(present, missing);
    return ratio;
  };
  const handDetectedRatio = { dominant: ratioOf("dominant"), non_dominant: ratioOf("non_dominant") };
  const detectedRatio = Math.min(handDetectedRatio.dominant, handDetectedRatio.non_dominant);

  return {
    detectedRatio,
    handDetectedRatio,
    labelConflicts: assigned.stats.conflicts,
    fps,
    durationMs,
    // Stable sort: ties keep the QUALITY_ISSUES order.
    issues: QUALITY_ISSUES.filter((k) => missing[k] > 0).sort((a, b) => missing[b] - missing[a]),
    evaluable: detectedRatio >= MIN_DETECTED_RATIO,
  };
}

/**
 * Adds the hand's missing frames to `missing`. A gap is "left the frame" if the hand touches
 * the image edge right before or right after it, otherwise "lost" (occlusion, lighting).
 */
function attributeGaps(
  present: readonly (HandEntry | undefined)[],
  missing: Record<QualityIssue, number>,
): void {
  if (!present.some(Boolean)) {
    // `|| 1`: a recording with no frames still needs a cause.
    missing.hand_not_found += present.length || 1;
    return;
  }
  let i = 0;
  while (i < present.length) {
    if (present[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < present.length && !present[j]) j++;
    const touchesEdge = [present[i - 1], present[j]].some((h) => h && nearEdge(h.img));
    missing[touchesEdge ? "hand_left_frame" : "hand_lost"] += j - i;
    i = j;
  }
}

function nearEdge(img: readonly Point2D[]): boolean {
  return img.some(
    (p) => p.x < EDGE_MARGIN || p.x > 1 - EDGE_MARGIN || p.y < EDGE_MARGIN || p.y > 1 - EDGE_MARGIN,
  );
}
