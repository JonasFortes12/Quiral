import { describe, expect, it } from "vitest";
import { assignHands, createHandAssigner, imageChirality, type RawFrame } from "./assign-hands";
import type { MediaPipeHandedness, RawHand } from "./worker-protocol";

/** Synthetic hand: all 21 points at the wrist position is enough for side assignment. */
function hand(label: MediaPipeHandedness, x: number, score = 0.9): RawHand {
  return {
    handedness: label,
    handednessScore: score,
    img: Array.from({ length: 21 }, () => ({ x, y: 0.5 })),
    world: Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })),
  };
}

function frame(timestampMs: number, ...hands: RawHand[]): RawFrame {
  return { timestampMs, hands };
}

const rightHanded = { dominantHand: "right", mirrored: false } as const;

/** Wrist x of the dominant / non-dominant hand in frame i. */
function wristX(result: ReturnType<typeof assignHands>, i: number) {
  const hands = result.frames[i]?.hands ?? [];
  return {
    dominant: hands.find((h) => h.hand === "dominant")?.img[0]?.x,
    nonDominant: hands.find((h) => h.hand === "non_dominant")?.img[0]?.x,
  };
}

describe("assignHands", () => {
  it("maps consistent labels to dominant / non-dominant for a right-handed user", () => {
    const result = assignHands([frame(0, hand("Left", 0.3), hand("Right", 0.7))], rightHanded);
    expect(wristX(result, 0)).toEqual({ dominant: 0.7, nonDominant: 0.3 });
    expect(result.stats.conflicts).toBe(0);
  });

  it("maps the left hand to dominant for a left-handed user", () => {
    const result = assignHands([frame(0, hand("Left", 0.3), hand("Right", 0.7))], {
      dominantHand: "left",
      mirrored: false,
    });
    expect(wristX(result, 0)).toEqual({ dominant: 0.3, nonDominant: 0.7 });
  });

  it("inverts labels when the image is mirrored", () => {
    const result = assignHands([frame(0, hand("Left", 0.3), hand("Right", 0.7))], {
      dominantHand: "right",
      mirrored: true,
    });
    expect(wristX(result, 0)).toEqual({ dominant: 0.3, nonDominant: 0.7 });
  });

  it("resolves a duplicated label by wrist proximity to the previous frame", () => {
    const result = assignHands(
      [
        frame(0, hand("Left", 0.3), hand("Right", 0.7)),
        // Both labeled Left; positions barely moved.
        frame(83, hand("Left", 0.71, 0.95), hand("Left", 0.31, 0.6)),
      ],
      rightHanded,
    );
    expect(wristX(result, 1)).toEqual({ dominant: 0.71, nonDominant: 0.31 });
    expect(result.stats).toEqual({ conflicts: 1, resolvedByTracking: 1, resolvedByScore: 0 });
  });

  it("keeps history across frames without hands", () => {
    const result = assignHands(
      [
        frame(0, hand("Left", 0.3), hand("Right", 0.7)),
        frame(83),
        frame(167, hand("Right", 0.32), hand("Right", 0.69)),
      ],
      rightHanded,
    );
    expect(result.frames[1]?.hands).toEqual([]);
    expect(wristX(result, 2)).toEqual({ dominant: 0.69, nonDominant: 0.32 });
    expect(result.stats.resolvedByTracking).toBe(1);
  });

  it("without history, trusts the more confident label and gives the other hand the opposite side", () => {
    const result = assignHands(
      [frame(0, hand("Right", 0.3, 0.6), hand("Right", 0.7, 0.95))],
      rightHanded,
    );
    expect(wristX(result, 0)).toEqual({ dominant: 0.7, nonDominant: 0.3 });
    expect(result.stats).toEqual({ conflicts: 1, resolvedByTracking: 0, resolvedByScore: 1 });
  });

  it("assigns a single hand by its label", () => {
    const result = assignHands([frame(0, hand("Left", 0.3))], rightHanded);
    expect(result.frames[0]?.hands.map((h) => h.hand)).toEqual(["non_dominant"]);
  });

  it("always lists the dominant hand first and keeps timestamps", () => {
    const result = assignHands([frame(42, hand("Right", 0.7), hand("Left", 0.3))], {
      dominantHand: "left",
      mirrored: false,
    });
    expect(result.frames[0]?.tMs).toBe(42);
    expect(result.frames[0]?.hands.map((h) => h.hand)).toEqual(["dominant", "non_dominant"]);
  });

  it("does not mutate the input", () => {
    const input = [frame(0, hand("Right", 0.3, 0.6), hand("Right", 0.7, 0.95))];
    const snapshot = structuredClone(input);
    assignHands(input, rightHanded);
    expect(input).toEqual(snapshot);
  });
});

describe("imageChirality", () => {
  it("is the body side of the hand when the image is not mirrored", () => {
    expect(imageChirality("dominant", rightHanded)).toBe("right");
    expect(imageChirality("non_dominant", rightHanded)).toBe("left");
    expect(imageChirality("dominant", { dominantHand: "left", mirrored: false })).toBe("left");
  });

  it("flips when the image is mirrored", () => {
    expect(imageChirality("dominant", { dominantHand: "right", mirrored: true })).toBe("left");
    expect(imageChirality("non_dominant", { dominantHand: "right", mirrored: true })).toBe("right");
  });
});

describe("createHandAssigner", () => {
  it("pushing frame by frame gives the same result as assignHands", () => {
    const frames = [
      frame(0, hand("Left", 0.3), hand("Right", 0.7)),
      frame(83, hand("Right", 0.32), hand("Right", 0.69)), // conflict → tracking
      frame(166),
      frame(250, hand("Right", 0.7, 0.8)),
    ];
    const batch = assignHands(frames, rightHanded);
    const assigner = createHandAssigner(rightHanded);
    expect(frames.map((f) => assigner.push(f))).toEqual(batch.frames);
    expect(assigner.stats).toEqual(batch.stats);
    expect(batch.stats.resolvedByTracking).toBe(1);
  });
});
