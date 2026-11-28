# Live Analysis Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** While a video is analyzed on the device, show the hand skeleton the algorithm sees over the video, plus the per-frame metric readings, for students and preceptors alike.

**Architecture:** `analyzeVideo` reports each worker frame through a new `onFrame` callback. `VideoAnalyzer` passes it through an incremental hand assigner (the same code `computeAnalysis` uses), computes raw per-frame readings, draws them on a canvas over the `<video>`, and renders a readings table. The final pipeline (`computeAnalysis`) stays unchanged and pure; the live path is display only.

**Tech Stack:** Next.js App Router, React, TypeScript strict, Tailwind 4, Canvas 2D, Vitest.

**Spec:** the decisions below (from the design session on 2026-11-28) and the approved mock `docs/design/live-analysis-concepts.html` (Concept A).

## Decisions (spec)

- Q1: one pure geometry module, reused later by the replay (FR-50).
- Q2: live values are **raw per frame** (unsmoothed), labeled "Leitura do quadro. O resultado usa o vídeo inteiro."
- Q3: 4 readings (orientation and thumb–index distance × dominant/non-dominant). A missing hand shows "não detectada", never a frozen value.
- Q4: on the video: skeleton, the thumb tip–index tip segment highlighted (thicker), a distance pill at its midpoint, and a "D · 34°" / "ND · 131°" pill next to the wrist.
- Q5: no throttling; draw each frame as it arrives.
- Q6: no reference band live.
- Q7: the student is still redirected to results; the last drawn frame stays on screen when the analysis ends without a redirect (preceptor, quality gate, cancel).
- Q8: no on/off toggle; readings and canvas are `aria-hidden`; the existing `role="status"` phrase stays the only announcement.
- Q9: identical for student and preceptor (it lives inside `VideoAnalyzer`).
- Q10/Q16/Q17: `assignHands` becomes a wrapper over an incremental `createHandAssigner`; output identical; the live path uses its own instance.
- Q11: **no `PIPELINE_VERSION` bump**.
- Q13: both hands Vicryl violet. Dominant: solid lines, solid joints. Non-dominant: dashed lines (6/5), hollow joints. Every stroke has a white under-stroke so it reads on dark and light video.
- Q14/Concept A: during analysis the video stage grows to fill the space left above the readings card (min 180 px); the progress bar and frame count move into the sticky action bar above "Cancelar".
- Q15/Q22: orientation on an empty 0–180 track (no band) with the mark at `gaugeLayout("hand_orientation", v, null).you`; dominant mark = 3 px solid bar, non-dominant = hollow bar; anchors "0° baixo" / "180° cima" written once under both tracks. Distance as a number in the last column.
- Q21: while running, the privacy line is the short "No aparelho" with the phone icon, in the sticky bar.

## Global Constraints

- UI strings in pt-BR, only in `lib/strings.ts`; numbers only through `lib/format.ts`.
- Do not change `lib/cv/metrics.ts`, `lib/cv/orientation.ts`, smoothing, or `PIPELINE_VERSION`.
- DESIGN.md: violet only for the student's (measured person's) values; flat, no shadows; nothing under 14 px; tabular numbers; the live mark **jumps** per frame (no CSS transition).
- Canvas and readings are `aria-hidden="true"`.
- The video still never leaves the device; nothing new is sent to Supabase.

## Review Focus

1. **Canvas sharpness on phones:** the canvas backing store must be `cssSize × devicePixelRatio`; a 1× canvas is blurry on every phone. (Task 3, manual check.)
2. **Letterboxing:** a portrait 9:16 video inside a wider stage has side bars; points must land on the hands, not on the stage box. (Task 2 tests.)
3. **New file after a run or cancel:** skeleton and readings from the previous video must disappear. (Task 4 step.)
4. **Stage resize** (stage shrinks back after the run, phone rotates): the last frame is redrawn at the new size, not stretched. (Task 4, ResizeObserver.)
5. **A video where no hand is ever found:** both rows show "não detectada", no crash, quality gate still works. (Task 2 test for `liveReadings` with an empty frame.)

---

### Task 1: Incremental hand assigner

**Files:**
- Modify: `lib/cv/assign-hands.ts`
- Test: `lib/cv/assign-hands.test.ts`

**Interfaces:**
- Produces:
  - `createHandAssigner(options: AssignHandsOptions): { push(frame: RawFrame): FrameResult; readonly stats: AssignHandsStats }`
  - `assignHands(frames, options)` keeps its signature and result.

- [ ] **Step 1: Write the failing test** in `assign-hands.test.ts`, reusing the file's `hand()`/`frame()` helpers:

```ts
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
  });
});
```

- [ ] **Step 2: Run** `npx vitest run lib/cv/assign-hands.test.ts` → FAIL (`createHandAssigner` is not exported).
- [ ] **Step 3: Implement.** Move the loop body of `assignHands` into `push`, with `lastWrist` and `stats` as closure state; `assignHands` becomes `const a = createHandAssigner(options); return { frames: frames.map((f) => a.push(f)), stats: a.stats };`. Update the doc comment.
- [ ] **Step 4: Run** `npm test` → all PASS, including every pre-existing `assignHands` and `computeAnalysis` test unchanged.
- [ ] **Step 5: Commit** `refactor(cv): incremental hand assigner`.

### Task 2: Live readings and overlay geometry (pure)

**Files:**
- Create: `lib/cv/overlay.ts`
- Test: `lib/cv/overlay.test.ts`
- Modify: `lib/format.ts`, `lib/format.test.ts`

**Interfaces:**
- Consumes: `FrameResult`, `Hand` (`lib/cv/types.ts`); `handOrientation`, `thumbIndexDistance`, `imageChirality`; `AssignHandsOptions`.
- Produces (all in `lib/cv/overlay.ts`):
  - `type LiveHand = { img: Point2D[]; orientation: number | null; thumbIndex: number | null }`
  - `type LiveReadings = Record<Hand, LiveHand | null>` (null = hand not detected in this frame)
  - `liveReadings(frame: FrameResult, options: AssignHandsOptions): LiveReadings`
  - `type Rect = { x: number; y: number; w: number; h: number }`
  - `contentRect(boxW: number, boxH: number, videoW: number, videoH: number): Rect`: the `object-fit: contain` area inside the box
  - `toCanvas(p: Point2D, rect: Rect, mirrored: boolean): Point2D`: normalized 0–1 → px; `x` flipped when mirrored
- `lib/format.ts`: `formatValue(metric, value, "")` returns the number with no trailing space.

- [ ] **Step 1: Write the failing tests** in `overlay.test.ts`:
  - `contentRect(300, 300, 1920, 1080)` → `{ x: 0, y: 65.625, w: 300, h: 168.75 }` (landscape letterboxed top/bottom).
  - `contentRect(335, 318, 1080, 1920)` → `w` ≈ 178.875, `h` 318, `x` ≈ 78.06, `y` 0 (portrait pillarboxed).
  - `toCanvas({x:0.25,y:0.5}, {x:10,y:20,w:100,h:200}, false)` → `{x:35,y:120}`; with `mirrored: true` → `{x:85,y:120}`.
  - `liveReadings` on a frame with only a dominant palm-down synthetic hand (reuse the palm-down `world` fixture style from `orientation.test.ts`) → `dominant.orientation` within 5 of 0, `dominant.thumbIndex` a finite number, `non_dominant` is `null`.
  - `liveReadings({ tMs: 0, hands: [] }, opts)` → `{ dominant: null, non_dominant: null }`.
  - In `format.test.ts`: `formatValue("thumb_index_dist", 0.214, "")` → `"0,21"`.
- [ ] **Step 2: Run** `npx vitest run lib/cv/overlay.test.ts lib/format.test.ts` → FAIL.
- [ ] **Step 3: Implement** `overlay.ts` (orientation via `handOrientation(h.world, imageChirality(h.hand, options))`, the same calls `computeAnalysis` uses) and the `formatValue` empty-unit fix.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(cv): live readings and overlay geometry`.

### Task 3: Canvas drawing

**Files:**
- Modify: `lib/cv/overlay.ts` (drawing lives next to the geometry, for the future replay)

**Interfaces:**
- Consumes: Task 2 types.
- Produces: `drawHands(ctx: CanvasRenderingContext2D, readings: LiveReadings, rect: Rect, mirrored: boolean, labels: { dominant: string; nonDominant: string }): void`. Clears the canvas first, so `null` readings draw nothing for that hand. The caller sets `ctx` scale for `devicePixelRatio`.

- [ ] **Step 1: Implement `drawHands`.** Bone list = MediaPipe `HAND_CONNECTIONS` (21 bones: thumb 0-1-2-3-4, index 0-5-6-7-8, middle 9-10-11-12, ring 13-14-15-16, pinky 17-18-19-20, palm 5-9, 9-13, 13-17, 0-17). Colors are hard-coded hex from DESIGN.md (`#6A3BA6`, `#FFFFFF`) with a one-line comment (canvas cannot read Tailwind tokens). Per hand: white 6 px under-stroke, then violet 3 px stroke (non-dominant `setLineDash([6,5])`); joints r=3.5 (dominant: violet fill + white 1.5 ring; non-dominant: white fill + violet 2 px ring); segment 4→8 white 9 px + violet 5 px, solid for both hands; pills: white, fully rounded, 24 px tall, 14 px bold violet text in the page font (`ctx.font = "700 14px 'Atkinson Hyperlegible Next', system-ui"`). Wrist pill `"${label} · ${formatValue(...)}"` offset 34 px sideways (left for non-dominant, right for dominant), distance pill 22 px above the 4–8 midpoint. Clamp pill x/y so they stay inside the canvas. Skip a pill whose value is null.
- [ ] **Step 2: Typecheck** `npm run typecheck` → no errors.
- [ ] **Step 3: Commit** `feat(cv): draw hand skeleton overlay`.

(Drawing is verified in the browser in Task 4, as decided in Q12.)

### Task 4: Live view in the analyzer

**Files:**
- Modify: `lib/cv/analyze-video.ts`, `components/video-analyzer.tsx`, `lib/strings.ts`
- Create: `components/live-readings.tsx`

**Interfaces:**
- Consumes: `createHandAssigner` (Task 1), `liveReadings`, `contentRect`, `drawHands`, `LiveReadings` (Tasks 2–3), `gaugeLayout`, `formatValue`.
- Produces:
  - `AnalyzeOptions.onFrame?: (frame: WorkerFrameResult) => void`, called right after each `detect` resolves, before `onProgress`.
  - `LiveReadingsTable({ readings }: { readings: LiveReadings | null })`: `null` = preparing (both rows "—").
  - `strings.analyzer.live = { caption: "Leitura do quadro.", captionRest: "O resultado usa o vídeo inteiro.", orientation: "Orientação da palma", distance: "Polegar–indicador", dominantShort: "D", nonDominantShort: "ND", notDetected: "não detectada", empty: "—", anchorStart: "0° baixo", anchorEnd: "180° cima", onDevice: "No aparelho", frame: (done: number, total: number) => \`Quadro ${done} de ${total}\` }`.

- [ ] **Step 1: `analyze-video.ts`.** Add `onFrame` and call it with each frame result.
- [ ] **Step 2: `LiveReadingsTable`.** Follow the Concept A mock (`docs/design/live-analysis-concepts.html`, `.readings`/`.tbl` styles): white card, 1 px line, 16 px radius, 12/16 px padding; caption line; a 4-column grid `28px 1fr 46px 76px` (key, track, angle, distance); column headers "Orientação da palma" (spans track + angle) and "Polegar–indicador" (right-aligned); one row per hand with the legend swatch (solid / dashed) + "D"/"ND" in violet bold; the track is the band gauge track (12 px, page fill, 1 px line-strong, 8 px radius) and the mark sits at `gaugeLayout("hand_orientation", v, null).you`%, **no transition**; when a hand is `null` the track gets a dashed `line` border, no mark, and "não detectada" spans the angle and distance cells; anchors under the tracks. Values 18 px bold tabular. Root has `aria-hidden="true"`.
- [ ] **Step 3: `VideoAnalyzer` stage.** Wrap the `<video>` in a `relative` stage; add an absolutely positioned `<canvas aria-hidden="true">` covering it. While running, the stage height is `max(180px, 100dvh − 26rem)` (shortcut comment: fixed offset for top bar + header + readings + sticky bar; tune it if those change); otherwise keep `max-h-64`. Keep the video mounted exactly as today.
- [ ] **Step 4: Wiring.** One `const MIRRORED = false` (move the existing shortcut comment onto it) used by both `computeAnalysis` and the live path. In `handleAnalyze`, create `createHandAssigner({ dominantHand, mirrored: MIRRORED })` and pass `onFrame: (f) => { const r = liveReadings(assigner.push(f), opts); lastRef.current = r; setReadings(r); paint(); }`. `paint()` sizes the canvas to its CSS box × `devicePixelRatio`, computes `contentRect(box, video.videoWidth, video.videoHeight)`, and calls `drawHands`. A `ResizeObserver` on the stage calls `paint()` (Review Focus 4). In `handleFile`, clear `lastRef`, `readings`, and the canvas (Review Focus 3). Leave the canvas as is on finish/cancel (Q7).
- [ ] **Step 5: Layout while running.** Render `<LiveReadingsTable>` below the stage only while running (`readings` null until the first frame). Move the progress bar and the frame line (`t.live.frame`) into the sticky bar above "Cancelar", with the phone icon + `t.live.onDevice` right-aligned on the same line; keep the `role="status"` element with its sr-only `t.running` phrase. Hide the long privacy line while running (Q21).
- [ ] **Step 6: Verify.** `npm run typecheck && npm run lint && npm test` → clean. Then `npm run dev`, analyze a real practice video as a student and as a preceptor, and check at 375×667 and 390×844: skeleton on the hands (portrait and landscape video), sharp lines, nothing cut off by the sticky bar, a hand leaving the frame shows "não detectada", cancel keeps the last frame, picking a new file clears it, the student still lands on `/analyses/[id]`.
- [ ] **Step 7: Commit** `feat: live hand overlay and readings during analysis`.

### Task 5: Design docs

**Files:**
- Modify: `DESIGN.md` (Components → "Analysis progress"), `docs/design/mock.html`, `docs/design/README.md`
- Delete: `docs/design/live-analysis-concepts.html` (after copying the frames)

- [ ] **Step 1:** In DESIGN.md "Analysis progress", describe the running state: stage grows, skeleton overlay styles (Q13), live readings table, progress in the sticky bar, short privacy line while running, mark jumps without transition.
- [ ] **Step 2:** Copy the three Concept A frames (running, hand lost, preparing) into `docs/design/mock.html` next to the existing "analyze: running" frame, replacing it; add "live readings, hand not detected" to the analyze row of the README screen inventory.
- [ ] **Step 3: Commit** `docs(design): live analysis view`.
