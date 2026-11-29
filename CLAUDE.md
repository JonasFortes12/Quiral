# CLAUDE.md

Project guide for AI assistants working on this codebase. Read this whole file before proposing architecture, writing code, or changing the data model. Functional and non-functional requirements and user stories (with acceptance criteria) live in `REQUIREMENTS.md`. If the two files disagree, raise the conflict instead of picking one silently. Working project name: **Quiral**.

## What the project is

A web app (PWA, used on phones) where **medical students record themselves practicing basic surgical techniques on a simulator** (synthetic skin pad) and get an **automatic, explainable assessment** of their technique, produced by computer vision.

- Catalog of well-defined practices. First version: **suturing** (simple interrupted stitch with instrument tie). Second: **incision**.
- Before each practice, the app shows a **criteria screen**: what will be evaluated, why, and which reference technique it is based on. The same criteria generate the feedback afterwards. This transparency is a core requirement, not a UI detail.
- The assessment is **formative** (for training). It does not replace the preceptor and does not produce an official grade.
- The reference standard comes from **preceptors at the UFC School of Medicine**, recorded with the same app and the same pipeline.

### Institutional context

- Proposal designed for the *Prêmio Inteligência Artificial e Formação Universitária* (Cátedra Luíza de Teodoro, Federal University of Ceará — UFC, Call nº 1/2026): Category III (Technological Solutions), Axis III (AI and Pedagogical Innovation, "new forms of assessment"), Area 2 (Health Sciences). Submissions for that edition closed on 2026-10-31. The project continues for future editions and other calls.
- The call's evaluation criteria guide product decisions: originality and relevance, technical rigor, applicability and impact, and **ethical and transparent use of AI**.

### Scientific basis

- **Main reference:** Gomez et al., *Explainable AI for Automated User-specific Feedback in Surgical Skill Acquisition* (Johns Hopkins, arXiv 2508.02593, 2025). Same suturing task. Pipeline: hand and instrument detection (YOLOX), hand pose, gesture segmentation (MS-TCN++), interpretable proxies (hand orientation, thumb–index distance) compared to the expert average, feedback with the 3 largest deviations and an expert video for each gesture.
- **Lessons from the paper that this project adopts:**
  - Explainable, criterion-level feedback, not a black-box single score.
  - Video capture is the weak point (lighting, occlusion, frontal view only, no depth). Hence: standardized capture and a quality check.
  - The study (n=12) found no statistically significant difference between AI feedback and watching an expert video. Validation with preceptors is mandatory before any claim of effectiveness.
- **This project's differentiators:** phone-based, Portuguese, standardized capture, explainable criterion-level assessment, assessment of both process (video) and product (photo of the result), local validation with preceptors.

## Scope by phase

### Phase 1: POC (current)
- Practice: suturing, **one gesture per recording** (e.g., "do only the instrument tie, 3 times"). This removes the need for automatic gesture segmentation in this phase.
- Metrics: **hand orientation** and **thumb–index distance** (dominant and non-dominant hand).
- All processing runs **in the student's browser**. The student's video never leaves the device.
- Preceptor mode: preceptors create and manage their own practices and record the reference of each.
- Criteria screen, recording screen with framing guide, results screen with chart and expert band, replay with markers.

### Phase 2: MVP
- Full suturing practice with more criteria. Classic motion metrics: total time, number of movements, path length, idle time.
- **Photo of the final result**: stitch spacing, distance from the wound edge, alignment, number of stitches.
- Printed **ArUco** marker on the pad to convert pixels to mm and correct perspective.
- Preceptor dashboard (class, progress).
- Incision, assessed mainly from the photo of the result.

### Phase 3: heavy models
- Instrument detection (needle driver, forceps, scissors) and automatic gesture segmentation.
- May require a Python GPU service (see Architecture).
- Global score only after validation against OSATS ratings by preceptors.

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | **Next.js** (App Router) + **TypeScript** + React | PWA for phones |
| Computer vision (client) | **MediaPipe Hand Landmarker** (`@mediapipe/tasks-vision`) | 21 points per hand, handedness, 3D coordinates in meters. Apache 2.0 license |
| CV execution | **Web Worker** | Keeps inference off the main thread |
| Capture | `getUserMedia` + `MediaRecorder` | Requires HTTPS. Also accept uploading a recorded video |
| Drawing | Canvas 2D | Hand skeleton, framing guide |
| Charts | Recharts (or Chart.js) | Time series with expert band |
| Backend / BaaS | **Supabase** | Auth, Postgres, Row Level Security, Storage, Realtime |
| Hosting | Vercel (frontend) + Supabase Cloud, São Paulo region if available | Consider UFC servers for LGPD |
| Phase 3 (future) | FastAPI + queue + GPU (Modal/RunPod or UFC server) | YOLO26, RTMPose (rtmlib), MS-TCN++ |
| Annotation (future) | CVAT or Label Studio | Instruments and gestures |
| Offline analysis | Jupyter + pandas | Preceptor reference, validation |

### Alternatives considered
- **RTMPose via rtmlib** (ONNX, Python server): plan B if MediaPipe fails with gloves or instrument occlusion.
- **YOLO26 (Ultralytics)**: instrument detection in Phase 3, exportable to ONNX and runnable in the browser via ONNX Runtime Web. **Watch the AGPL-3.0 license**: it requires open-sourcing the code or buying a commercial license. Evaluate before adopting.
- **OpenCV / opencv.js**: ArUco and perspective correction.

## Architecture

### Phases 1 and 2 (no CV server)

```
Phone (Next.js, client)
  ├─ main thread: UI, recording/upload, frame extraction, charts, replay
  └─ Web Worker: MediaPipe (WASM) → 21 points/hand per frame
        ↓ summary metrics + reduced series + events + landmarks (no video)
Supabase
  ├─ Auth (restricted to UFC institutional emails)
  ├─ Postgres + RLS (practices, criteria, reference, analyses, events)
  ├─ comparison function (RPC) → classifies each criterion
  └─ Storage (only preceptor videos in the POC)
```

### Phase 3 (an addition, no rewrite)
1. The app uploads the video to Supabase Storage and creates a `pending` row in `analyses`.
2. A Python service (FastAPI), triggered by a database webhook or a queue, processes it on GPU.
3. It writes results back to Postgres. The frontend updates via Realtime.

Do not use Next.js/Vercel serverless functions or Supabase Edge Functions to process video: they have execution time limits, no GPU, and no Python CV ecosystem.

## Computer vision pipeline (Phase 1)

### Model files
- The npm package ships the JS code and the **WASM runtime** (`node_modules/@mediapipe/tasks-vision/wasm/`).
- The **`hand_landmarker.task` model** (about 7.5 MB, float16) **is not in the npm package**. Download it from:
  `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task`
- Self-host both under `/public`, no CDN in production:
  - WASM → `public/mediapipe/wasm/` (copied by a `postinstall` script)
  - model → `public/models/hand_landmarker.task` (committed to the repository)
- **Pin the version** of `@mediapipe/tasks-vision` (no `^`). The JS package and WASM must match, and changing the model changes the measured values.

### Web Worker
- The worker has no DOM access. The main thread seeks the `<video>` (`currentTime` + `seeked` event), creates an `ImageBitmap`, and **transfers** it to the worker with `postMessage(msg, [bitmap])`.
- The worker runs `detectForVideo(bitmap, timestampMs)` in `runningMode: "VIDEO"` and calls `bitmap.close()`.
- Timestamps in ms, **strictly increasing**, frames **in order**: VIDEO mode tracks the hand across frames.
- Backpressure: send the next frame only after receiving the previous result.
- Sampling rate: 10–15 fps (default 12). Short practice videos, 15–20 s per gesture.
- Start with `delegate: "CPU"`. GPU inside the worker depends on OffscreenCanvas and varies across browsers (especially Safari/iOS).
- **Known risk:** MediaPipe has had incompatibilities with *module workers* (`importScripts` not supported error). Test this first. Workarounds: a classic worker, or replacing the `importScripts` call with a dynamic import that sets `self.ModuleFactory`.
- In Next.js: the component using the worker needs `"use client"` and must be loaded with `dynamic(..., { ssr: false })`. Create the worker with `new Worker(new URL("./worker.ts", import.meta.url))`.
- Optional: run the same worker at 3–5 fps during recording, only to check framing (hands out of frame, low light).

### Handedness
- MediaPipe labels the **person's** hand, not the viewer's. **A mirrored image flips the label**, and the front camera usually mirrors. Handle this explicitly.
- The app domain uses **dominant / non-dominant hand**, not left/right. The student profile stores the dominant hand (left-handed users are supported from day one).

### Metrics
MediaPipe landmark indices: 0 wrist, 4 thumb tip, 5 index MCP, 8 index tip, 9 middle MCP, 17 pinky MCP. Use `worldLandmarks` (3D, meters) for orientation.

- **Hand orientation (pronation/supination):** palm normal = `(lm[5] − lm[0]) × (lm[17] − lm[0])`. Flip the sign for a hand whose **image chirality** is left (body side, inverted if the image is mirrored) so both hands share the same convention. Angle to the camera axis `(0, 0, +1)` (MediaPipe z grows away from the camera), in degrees: ~0° palm down (pronated), ~180° palm up (supinated).
  - **Calibration (2026-11-21, `poc-0.2.0`):** axis sign confirmed. Setup: rear camera looking straight down, ~30 cm above the hands, phone **held by hand**, right hand only, ~6 s static clips. Medians: palm down 30°, palm up 142°, edge-on 113°. Readings are compressed ~25–40° toward the middle, most likely from hand/camera tilt (handheld phone), a not-flat palm, and monocular depth estimation. Poses stay clearly separable (112° between palm down and palm up). A camera tilt shifts readings by a similar amount, so the capture protocol must fix the camera angle.
- **Thumb–index distance:** `|lm[4] − lm[8]| / |lm[9] − lm[0]|`. Normalized by palm size, so no mm calibration is needed.
- **Temporal smoothing** is mandatory before summarizing: moving median or One Euro filter.
- **Summary value** per criterion: median of the series over the evaluated segment.

### Quality check
- If a hand is detected in fewer than ~70% of frames, **do not evaluate**: ask for a new recording with a hint about the problem (framing, lighting, occlusion).
- Store the quality indicators in `analyses.quality`.

## Preceptor reference and comparison

- Preceptors record through the app's **preceptor mode**: same phone setup, framing, worker, fps, smoothing, and model version as students. Reference and student values must never come from different pipelines.
- **Practices are owned by preceptors** (decided 2026-11-28). A preceptor (a teacher) creates a practice, and only its author records its reference: **one preceptor, many repetitions** per practice. The more repetitions, the more robust the reference. With n < 8 repetitions the reference is preliminary. Results always say whose reference it is ("Referência de *Nome*, N repetições"), so students know they are compared with one person's technique. This replaces the earlier target of 8–10 preceptors per reference.
- Practice lifecycle: `draft` (author and admins only) → `published` (needs ≥ 1 reference recording) → `archived` (out of the catalog; students still open old results). A practice with student analyses cannot be deleted. New practices get the 4 default criteria by trigger (placeholder texts; editing them comes later).
- The video is not stored, so each reference recording has a required, editable **note** describing it.
- `reference_values` is recomputed by a **trigger** on every insert/delete of `expert_recordings`; nobody calls `recompute_reference` directly.
- Store a **distribution** per criterion (n, mean, standard deviation, P10, P90), not just the mean.
- **Version** the reference by `pipeline_version` (MediaPipe version + metrics/events code version). If the model or a formula changes: recompute and create a new version. Old analyses keep the version they were computed with.
- Classification (server-side, Postgres function via `supabase.rpc` or a server action):
  - `low` if value < P10, `high` if value > P90, otherwise `within`
  - `z = (value − mean) / sd`
- Comparison lives **on the server** so the rule exists in one place and old analyses can be recomputed.

## Replay with markers

- The results screen offers a replay of the student's video with the hand skeleton drawn on a canvas overlay, a timeline with event markers, a synchronized metric chart, and event cards with explanatory feedback.
- **Video storage:** Phase 1 replays the local file (`URL.createObjectURL`, current session only). Phase 2 may keep the video on the device (OPFS/IndexedDB, with a delete button) or upload it **only with explicit consent**. Landmarks are stored in Supabase, so a **skeleton-only replay** (no video) works on any device.
- **Event detection** (`lib/cv/events.ts`, pure function, tested, part of `pipeline_version`):
  1. Mark frames outside P10–P90.
  2. Group consecutive frames into segments; merge gaps < 300 ms.
  3. Drop segments < 500 ms (tremor/detection noise).
  4. Severity = duration × area outside the band.
  5. Keep the top 3 deviations (same limit as the paper).
  6. Add up to 2 "good execution" events (long in-band segments).
  7. Record capture problems (hand lost) as `quality` events, never as technique errors.
- **Feedback text** comes from **templates** in `criteria` filled with the event numbers (start, end, peak, band), plus a correction tip and an expert clip. No free-form generated text in Phase 1: templates guarantee the feedback says exactly what was measured.
- **Sync details:**
  - Use `requestVideoFrameCallback` (exact `mediaTime`), with a `requestAnimationFrame` fallback. Do not rely on `timeupdate`.
  - Interpolate landmarks between analyzed frames (12 fps) to match the video frame rate (~30 fps); find neighbors by binary search on timestamps.
  - If the video is shown mirrored, mirror the skeleton's x coordinate too.
  - 2D landmarks are normalized 0–1: scale to the displayed video size, accounting for `object-fit` letterboxing.
- **Event card behavior:** seek to 1 s before the segment, play at 0.5×, loop the segment, show text and tip, and show the preceptor clip of the same gesture side by side.

## Data model (initial sketch)

```sql
practices (id, slug, title, instructions, author_id, status)   -- status: draft | published | archived
criteria (id, practice_id, metric, hand, gesture, label, explanation,
          feedback_low, feedback_high, unit,
          event_template_low, event_template_high, tip_low, tip_high,
          expert_clip_path, expert_clip_start_ms)
expert_recordings (id, practice_id, expert_id, pipeline_version,
                   metrics jsonb, note, video_path, created_at)
reference_values (criterion_id, pipeline_version, n, n_experts, mean, sd, p10, p90)
analyses (id, student_id, practice_id, pipeline_version,
          quality jsonb, series jsonb, frames_path, created_at)
analysis_results (analysis_id, criterion_id, value, status, z)
analysis_events (id, analysis_id, criterion_id, kind, status,
                 start_ms, end_ms, peak_ms, peak_value, severity)
                 -- kind: deviation | good | quality (replay markers)
profiles (user_id, role, dominant_hand, display_name, ...)   -- role: student | preceptor | admin
```

- `criteria` is the **single source** for the criteria screen (before) and the feedback texts (after).
- Initial `metric` values: `hand_orientation`, `thumb_index_dist`. `hand`: `dominant` | `non_dominant`.
- RLS: students see only their own data and published practices (plus archived ones they have analyses in); preceptors write only their own practices and their recordings; admins manage all; `reference_values` is written only by the trigger and `criteria` only by admins (and the default-criteria trigger).
- The author name reaches students through the `author_name(practices)` computed field (security definer, exposes only `display_name`), never through `profiles`.

## Product and ethics principles (non-negotiable)

- **Explainable:** every result shows criterion, value, reference band, and guidance text. No black-box single score in Phases 1 and 2.
- **Formative:** training language, never failure language. Does not replace the preceptor.
- **Useful feedback:** highlight at most the 3 largest deviations, each with a preceptor video of that gesture (the paper's format). Include positive moments too.
- **LGPD (Brazilian data protection law):** student video processed on-device and not stored in the POC; film only the hands; explicit consent for any storage; data kept in Brazil when possible.
- **Biases to test:** hand detection across skin tones, with and without gloves; left-handed users.
- **Scientific honesty:** do not claim pedagogical effectiveness without validation. Plan: agreement between the system and 2–3 preceptors (OSATS) and a pilot with one class.

## Reference datasets

- **AIxSuture** (RWTH Aachen, Zenodo): 314 videos of 157 students, open suturing, top-down GoPro, OSATS by 3 raters. Open. Good for validating skill-level metrics.
- **OSS Challenge** (MICCAI 2024–2025): extension of AIxSuture with trajectories and hand/instrument tracking annotations. Check access conditions.
- **Open Surgery Simulation** (Technion, Laufer group): 100 videos of 25 clinicians with gesture and tool-usage annotations. Basis of the reference paper. Request from the authors.
- **JIGSAWS** (robotic, da Vinci): reference only; of little use for phone video.
- No known public dataset of simulated **incision**: own data will need to be recorded.
- None of these datasets contains phone video filmed by the student. **An own dataset recorded at UFC is required.**

## Suggested repository structure

```
/app                      Next.js routes (App Router)
  /(student)/practices    catalog, criteria, recording, results, replay
  /preceptor              own practices, reference recordings, recording
/components
/lib/cv
  worker.ts               MediaPipe in a Web Worker
  metrics.ts              orientation, distance, smoothing, summary
  events.ts               moment detection for replay markers
  quality.ts              quality check
  pipeline-version.ts     pipeline version constant
/lib/supabase             client, generated types
/supabase/migrations      versioned SQL (schema, RLS, functions)
/public/mediapipe/wasm    WASM runtime (generated on postinstall)
/public/models            hand_landmarker.task
/notebooks                reference analysis and validation
```

## Conventions

- Strict TypeScript. Metric/event functions are pure and covered by unit tests with synthetic landmarks (e.g., palm down must give ~0°).
- Any change to `lib/cv/metrics.ts`, `lib/cv/events.ts`, smoothing, thresholds, or the MediaPipe version **requires bumping `pipeline_version`** and recomputing the reference.
- Schema changes only via migrations in `/supabase/migrations`.
- Code, comments, and docs in English. **UI strings in Brazilian Portuguese**, kept in one place.
- Do not add copyleft-licensed dependencies (e.g., AGPL) without an explicit recorded decision.

## Open decisions

- Confirm MediaPipe compatibility with a module worker in Next.js (test on day one).
- MediaPipe failure rate with gloves and instruments in front of the hand (decides whether RTMPose comes in early).
- Capture protocol: proposed **rear camera, top-down, ~30 cm above the hands** (used for the orientation calibration). Still open: a phone stand instead of handheld (recommended, the calibration was handheld), exact height, minimum lighting. Students and preceptors must film the same way.
- Final criteria for suturing and incision, defined with preceptors.
- Hosting: cloud (Vercel + Supabase) or UFC servers.
- Storage policy for student videos (default: do not store).
- Final project name (working name: Quiral).
