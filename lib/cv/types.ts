import type { Point2D, Point3D } from "./worker-protocol";

/** Physical side of the subject's body. Used only before mapping to the domain. */
export type BodySide = "left" | "right";

/** Domain hand: the app never reasons in left/right after assignment. */
export type Hand = "dominant" | "non_dominant";

/** Per-frame hands in domain terms (REQUIREMENTS.md §8, `FrameResult`). */
export type FrameResult = {
  tMs: number;
  hands: Array<{
    hand: Hand;
    img: Point2D[]; // 21 normalized 2D points (overlay)
    world: Point3D[]; // 21 points, meters (metrics)
    score: number;
  }>;
};

/** Metrics computed per hand (REQUIREMENTS.md §8, `MetricKey`); same values as `criteria.metric`. */
export type MetricKey = "hand_orientation" | "thumb_index_dist";

/** Key of a per-hand metric in summaries and series, e.g. "hand_orientation:dominant". */
export type MetricHandKey = `${MetricKey}:${Hand}`;
