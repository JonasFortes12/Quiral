import type { BodySide, FrameResult, Hand } from "./types";
import type { MediaPipeHandedness, Point2D, RawHand } from "./worker-protocol";

/** Minimal input shape: matches the worker's frame result without depending on it. */
export type RawFrame = {
  timestampMs: number;
  hands: readonly RawHand[];
};

export type AssignHandsOptions = {
  dominantHand: BodySide;
  /** True if the analyzed image is horizontally mirrored (MediaPipe labels flip). */
  mirrored: boolean;
};

export type AssignHandsStats = {
  /** Frames where both detected hands got the same side label. */
  conflicts: number;
  /** Conflicts resolved by wrist proximity to the previous known positions. */
  resolvedByTracking: number;
  /** Conflicts resolved by trusting the more confident label (no history yet). */
  resolvedByScore: number;
};

export type AssignHandsResult = {
  frames: FrameResult[];
  stats: AssignHandsStats;
};

type Sides = Partial<Record<BodySide, RawHand>>;
type Resolution = "labels" | "tracking" | "score";

const WRIST = 0;

/**
 * Maps MediaPipe hands to dominant/non-dominant for a whole recording.
 * Pure function: frames must be in chronological order. See `createHandAssigner`.
 */
export function assignHands(
  frames: readonly RawFrame[],
  options: AssignHandsOptions,
): AssignHandsResult {
  const assigner = createHandAssigner(options);
  return { frames: frames.map((frame) => assigner.push(frame)), stats: assigner.stats };
}

export type HandAssigner = {
  /** Assigns one frame; frames must be pushed in chronological order. */
  push: (frame: RawFrame) => FrameResult;
  readonly stats: AssignHandsStats;
};

/**
 * Incremental hand assignment, so a live view can label each frame as it arrives.
 *
 * Per-frame labels are trusted when they are consistent. When both hands come
 * with the same label (observed in real videos), the side is decided by which
 * assignment keeps each wrist closest to its last known position.
 */
export function createHandAssigner(options: AssignHandsOptions): HandAssigner {
  const lastWrist: Partial<Record<BodySide, Point2D>> = {};
  const stats: AssignHandsStats = { conflicts: 0, resolvedByTracking: 0, resolvedByScore: 0 };

  function push(frame: RawFrame): FrameResult {
    const { sides, resolution } = resolveSides(frame.hands, options.mirrored, lastWrist);

    if (resolution !== "labels") {
      stats.conflicts++;
      if (resolution === "tracking") stats.resolvedByTracking++;
      else stats.resolvedByScore++;
    }

    const hands: FrameResult["hands"] = [];
    for (const side of ["left", "right"] as const) {
      const raw = sides[side];
      if (!raw) continue;
      const wrist = raw.img[WRIST];
      // Frames without a hand keep the previous position: history survives short dropouts.
      if (wrist) lastWrist[side] = wrist;
      hands.push({
        hand: sideToHand(side, options.dominantHand),
        img: raw.img,
        world: raw.world,
        score: raw.handednessScore,
      });
    }
    // Deterministic order: dominant first.
    hands.sort((a, b) => handOrder(a.hand) - handOrder(b.hand));
    return { tMs: frame.timestampMs, hands };
  }

  return { push, stats };
}

export function sideToHand(side: BodySide, dominantHand: BodySide): Hand {
  return side === dominantHand ? "dominant" : "non_dominant";
}

/**
 * Side a domain hand *looks like* in the analyzed image: its body side, inverted when the
 * image is mirrored. Constant for a whole recording. Used by geometry that depends on
 * chirality (palm normal in `orientation.ts`).
 */
export function imageChirality(
  hand: Hand,
  { dominantHand, mirrored }: AssignHandsOptions,
): BodySide {
  const bodySide = hand === "dominant" ? dominantHand : opposite(dominantHand);
  return mirrored ? opposite(bodySide) : bodySide;
}

function resolveSides(
  rawHands: readonly RawHand[],
  mirrored: boolean,
  lastWrist: Partial<Record<BodySide, Point2D>>,
): { sides: Sides; resolution: Resolution } {
  // numHands is 2, but never assume: keep the two most confident detections.
  const [a, b] = [...rawHands].sort((x, y) => y.handednessScore - x.handednessScore);
  const sides: Sides = {};
  if (!a) return { sides, resolution: "labels" };

  const sideA = labelToSide(a.handedness, mirrored);
  if (!b) {
    sides[sideA] = a;
    return { sides, resolution: "labels" };
  }

  const sideB = labelToSide(b.handedness, mirrored);
  if (sideA !== sideB) {
    sides[sideA] = a;
    sides[sideB] = b;
    return { sides, resolution: "labels" };
  }

  // Conflict: both hands claim the same side.
  const prevLeft = lastWrist.left;
  const prevRight = lastWrist.right;
  const wristA = a.img[WRIST];
  const wristB = b.img[WRIST];
  if (prevLeft && prevRight && wristA && wristB) {
    const costAsLabeled = dist2(wristA, prevLeft) + dist2(wristB, prevRight); // a→left, b→right
    const costSwapped = dist2(wristA, prevRight) + dist2(wristB, prevLeft); // a→right, b→left
    if (costAsLabeled <= costSwapped) {
      sides.left = a;
      sides.right = b;
    } else {
      sides.left = b;
      sides.right = a;
    }
    return { sides, resolution: "tracking" };
  }

  // No history yet: trust the more confident label, the other hand takes the opposite side.
  sides[sideA] = a;
  sides[opposite(sideA)] = b;
  return { sides, resolution: "score" };
}

function labelToSide(label: MediaPipeHandedness, mirrored: boolean): BodySide {
  const side: BodySide = label === "Left" ? "left" : "right";
  return mirrored ? opposite(side) : side;
}

function opposite(side: BodySide): BodySide {
  return side === "left" ? "right" : "left";
}

function handOrder(hand: Hand): number {
  return hand === "dominant" ? 0 : 1;
}

// Squared distance is enough: we only compare costs. Normalized coordinates ignore
// aspect ratio, which is fine for choosing between two assignments.
function dist2(p: Point2D, q: Point2D): number {
  const dx = p.x - q.x;
  const dy = p.y - q.y;
  return dx * dx + dy * dy;
}
