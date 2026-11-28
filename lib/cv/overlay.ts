import { imageChirality, type AssignHandsOptions } from "./assign-hands";
import { LM, thumbIndexDistance } from "./metrics";
import { handOrientation } from "./orientation";
import { formatValue } from "@/lib/format";
import type { FrameResult, Hand } from "./types";
import type { Point2D } from "./worker-protocol";

/** One hand in one frame, for the live view: raw (unsmoothed) values, display only. */
export type LiveHand = { img: Point2D[]; orientation: number | null; thumbIndex: number | null };

/** null = the hand was not detected in this frame. */
export type LiveReadings = Record<Hand, LiveHand | null>;

export type Rect = { x: number; y: number; w: number; h: number };

/** Per-frame readings with the same metric functions `computeAnalysis` uses (before smoothing). */
export function liveReadings(frame: FrameResult, options: AssignHandsOptions): LiveReadings {
  const read = (hand: Hand): LiveHand | null => {
    const h = frame.hands.find((candidate) => candidate.hand === hand);
    if (!h) return null;
    return {
      img: h.img,
      orientation: handOrientation(h.world, imageChirality(hand, options)),
      thumbIndex: thumbIndexDistance(h.world),
    };
  };
  return { dominant: read("dominant"), non_dominant: read("non_dominant") };
}

/** Area the video actually occupies inside a box with `object-fit: contain`. */
export function contentRect(boxW: number, boxH: number, videoW: number, videoH: number): Rect {
  const scale = Math.min(boxW / videoW, boxH / videoH);
  const w = videoW * scale;
  const h = videoH * scale;
  return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h };
}

/** Normalized 0–1 landmark → canvas px. Mirrored video means mirrored skeleton. */
export function toCanvas(p: Point2D, rect: Rect, mirrored: boolean): Point2D {
  const x = mirrored ? 1 - p.x : p.x;
  return { x: rect.x + x * rect.w, y: rect.y + p.y * rect.h };
}

/** MediaPipe hand topology (HAND_CONNECTIONS). */
const BONES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12],
  [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17], [0, 17],
];

// Canvas cannot read Tailwind tokens: DESIGN.md vicryl and surface.
const VICRYL = "#6A3BA6";
const WHITE = "#FFFFFF";
const PILL_H = 24;

/**
 * Draws both hands (DESIGN.md, live analysis): white under-stroke so the skeleton reads on any
 * video; dominant solid, non-dominant dashed with hollow joints; thumb–index segment highlighted;
 * pills with the wrist angle and the thumb–index distance. The caller scales `ctx` for DPR.
 */
export function drawHands(
  ctx: CanvasRenderingContext2D,
  readings: LiveReadings,
  rect: Rect,
  mirrored: boolean,
  labels: { dominant: string; nonDominant: string },
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();

  for (const hand of ["non_dominant", "dominant"] as const) {
    const live = readings[hand];
    if (!live || live.img.length < 21) continue;
    const pts = live.img.map((p) => toCanvas(p, rect, mirrored));
    const dominant = hand === "dominant";
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    strokeBones(ctx, pts, WHITE, 6, []);
    strokeBones(ctx, pts, VICRYL, 3, dominant ? [] : [6, 5]);

    const thumb = pts[LM.THUMB_TIP]!;
    const index = pts[LM.INDEX_TIP]!;
    segment(ctx, thumb, index, WHITE, 9);
    segment(ctx, thumb, index, VICRYL, 5);

    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = dominant ? VICRYL : WHITE;
      ctx.fill();
      ctx.lineWidth = dominant ? 1.5 : 2;
      ctx.strokeStyle = dominant ? WHITE : VICRYL;
      ctx.stroke();
    }

    const wrist = pts[LM.WRIST]!;
    if (live.orientation !== null) {
      const label = `${dominant ? labels.dominant : labels.nonDominant} · ${formatValue("hand_orientation", live.orientation, "°")}`;
      pill(ctx, label, wrist.x + (dominant ? 34 : -34), wrist.y - 6, rect);
    }
    if (live.thumbIndex !== null) {
      pill(ctx, formatValue("thumb_index_dist", live.thumbIndex, ""), (thumb.x + index.x) / 2, (thumb.y + index.y) / 2 - 22, rect);
    }
    ctx.restore();
  }
}

function strokeBones(ctx: CanvasRenderingContext2D, pts: Point2D[], color: string, width: number, dash: number[]) {
  ctx.beginPath();
  for (const [a, b] of BONES) {
    ctx.moveTo(pts[a]!.x, pts[a]!.y);
    ctx.lineTo(pts[b]!.x, pts[b]!.y);
  }
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.setLineDash([]);
}

function segment(ctx: CanvasRenderingContext2D, p: Point2D, q: Point2D, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(q.x, q.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** White, fully rounded label centered on (x, y), kept inside the video area. */
function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, rect: Rect) {
  ctx.font = "700 14px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
  const w = ctx.measureText(text).width + 14;
  const cx = Math.min(Math.max(x, rect.x + w / 2), rect.x + rect.w - w / 2);
  const cy = Math.min(Math.max(y, rect.y + PILL_H / 2), rect.y + rect.h - PILL_H / 2);
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - PILL_H / 2, w, PILL_H, PILL_H / 2);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.fillStyle = VICRYL;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 1);
}
