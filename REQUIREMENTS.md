# Requirements & User Stories

**Project:** Quiral (working name) — explainable computer-vision feedback for surgical skills training
**Companion file:** `CLAUDE.md` (architecture, stack, CV pipeline details). If this file and `CLAUDE.md` disagree, raise the conflict instead of picking one silently.
**Status:** Draft v0.1 — Phase 1 (POC) is the current implementation target.

---

## 1. Purpose

Medical students practice basic surgical techniques (suturing, incision) on synthetic skin pads, usually without an expert watching. Quiral lets a student record themselves with a phone, analyzes hand technique with computer vision, and returns **criterion-level, explainable feedback** compared to a reference built from UFC preceptors.

Guiding principles (apply to every story):

- **Explainable:** every result shows the criterion, the measured value, the expert reference band, and a plain-language explanation. No black-box single score in Phases 1–2.
- **Formative:** training language, never pass/fail. The system does not replace the preceptor.
- **Privacy-first:** in Phase 1 the student's video is processed on-device and never uploaded.
- **Reproducible:** every measurement is tied to a `pipeline_version`; student and reference values must come from the same pipeline.
- **UI language:** Brazilian Portuguese. Code, comments, and this document: English.

## 2. Personas

| Persona | Description | Main goal |
|---|---|---|
| **Student** | Undergraduate medical student at UFC, uses a mid-range smartphone, practices alone at home or in the skills lab | Know what to correct in their technique, and see improvement over time |
| **Preceptor** | Surgeon/faculty member who teaches surgical skills | Create and manage practices and record the reference of each; later, follow students' progress |
| **Admin** | Project team member (developer/researcher) | Oversee every practice and reference, criteria texts, and pipeline versions |

## 3. Glossary

| Term | Meaning |
|---|---|
| Practice | A well-defined exercise in the catalog (e.g., "Instrument tie — 3 repetitions") |
| Criterion | One measurable aspect of a practice, tied to a metric, a hand, and (optionally) a gesture |
| Metric | A numeric measure computed from hand landmarks (e.g., `hand_orientation`, `thumb_index_dist`) |
| Reference band | Expert distribution for a criterion: n, mean, sd, P10, P90 |
| Analysis | One processed student recording |
| Event | A time segment of an analysis worth highlighting (deviation, good execution, or capture problem) |
| Pipeline version | Identifier combining MediaPipe version + metrics/events code version |
| Dominant hand | The student's or preceptor's preferred hand; used instead of left/right in the domain |

## 4. Scope by phase

| Phase | Scope |
|---|---|
| **1 — POC (current)** | Suturing, one gesture per recording. Metrics: hand orientation, thumb–index distance. On-device processing. Preceptor mode. Criteria screen, recording, quality check, results, replay with markers. |
| **2 — MVP** | Full suturing practice; motion metrics (time, number of movements, path length, idle time); photo of the final result; ArUco calibration; preceptor dashboard; incision practice (mainly photo-based); optional consented video upload. |
| **3 — Heavy models** | Instrument detection, automatic gesture segmentation, Python GPU service. Global score only after validation against preceptor OSATS ratings. |

**Out of scope for all phases (unless decided otherwise):** official grading, live/real-time coaching during the procedure, use on real patients, native mobile apps.

---

## 5. Functional requirements

Priority uses MoSCoW (M = Must, S = Should, C = Could). Phase = first phase where it is required.

### 5.1 Accounts and profiles

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-01 | Users sign in with Supabase Auth, restricted to UFC institutional email domains (configurable list). | M | 1 |
| FR-02 | Each user has a profile with `role` (`student` \| `preceptor` \| `admin`) and `dominant_hand` (`left` \| `right`). | M | 1 |
| FR-03 | The app asks for the dominant hand on first use and allows changing it later. | M | 1 |
| FR-04 | Users must accept a consent/terms screen (data use, on-device processing, what is stored) before the first recording. | M | 1 |

### 5.2 Practice catalog and criteria

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-10 | The app lists published practices from the `practices` table, each with its title and author (the preceptor's display name). | M | 1 |
| FR-11 | Before recording, the app shows a criteria screen generated from the `criteria` table: label, explanation, why it matters, and an expert demo clip when available. | M | 1 |
| FR-12 | The criteria screen shows capture instructions (phone support, framing, lighting, hands visible). | M | 1 |
| FR-13 | `criteria` is the single source for both the pre-practice screen and the feedback texts. | M | 1 |

### 5.3 Recording and capture

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-20 | The student can record in-app (`getUserMedia` + `MediaRecorder`) or upload an existing video file. | M | 1 |
| FR-21 | The recording screen shows a framing guide overlay. | M | 1 |
| FR-22 | During recording, a low-rate (3–5 fps) hand check warns when hands leave the frame or lighting is poor. | S | 1 |
| FR-23 | Mirroring from the front camera is handled consistently (landmark handedness and overlay drawing). | M | 1 |
| FR-24 | Recommended recording length per practice is shown (default 15–20 s for single-gesture practices). | S | 1 |

### 5.4 On-device analysis

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-30 | Hand landmarks are extracted with MediaPipe Hand Landmarker running in a Web Worker, `VIDEO` mode, ordered frames, strictly increasing timestamps. | M | 1 |
| FR-31 | Default sampling rate 12 fps (configurable 8–15). | M | 1 |
| FR-32 | The UI shows analysis progress and stays responsive; the student can cancel. | M | 1 |
| FR-33 | Metrics computed per frame: `hand_orientation` (degrees) and `thumb_index_dist` (ratio normalized by palm size), per hand, mapped to dominant/non-dominant. | M | 1 |
| FR-34 | Metric series are smoothed (moving median or One Euro filter) before summarizing. | M | 1 |
| FR-35 | Summary value per criterion = median of the smoothed series over the evaluated segment. | M | 1 |
| FR-36 | Quality check: if **either hand** (dominant or non-dominant) is detected in < 70% of frames (configurable), the analysis is not evaluated and the student gets a specific retake tip. | M | 1 |
| FR-37 | The student's video is never uploaded in Phase 1. | M | 1 |

### 5.5 Comparison and results

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-40 | The client sends summary values, quality info, reduced series, and events to Supabase; comparison runs server-side (Postgres function via RPC or Next.js server action). | M | 1 |
| FR-41 | Classification per criterion: `low` if value < P10, `high` if value > P90, otherwise `within`; also store `z = (value − mean) / sd`. | M | 1 |
| FR-42 | Comparison uses only the reference with the same `pipeline_version` as the analysis. If none exists, results show "reference unavailable" instead of comparing. | M | 1 |
| FR-43 | Results screen lists every criterion with status, value, reference band, explanation, and correction tip. | M | 1 |
| FR-44 | Results highlight at most 3 deviation items as priorities. | M | 1 |
| FR-45 | Results show a disclaimer that the feedback is formative, who the reference comes from (author, number of repetitions), and that it is preliminary when n < 8 repetitions. | M | 1 |
| FR-46 | The student can see their history of analyses: practice, date, and a per-analysis summary (criteria within the reference band, no single score). | S | 1 |
| FR-47 | The student can see the trend per criterion across analyses of the same practice. | S | 2 |

### 5.6 Replay with markers

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-50 | Replay plays the local video with a canvas overlay of the hand skeleton, synchronized via `requestVideoFrameCallback` (fallback: `requestAnimationFrame`). | M | 1 |
| FR-51 | Landmarks are interpolated between analyzed frames to match the video frame rate. | S | 1 |
| FR-52 | A timeline shows colored markers: red = deviation, green = good execution, gray = capture problem. Tapping a marker seeks to it. | M | 1 |
| FR-53 | A metric chart is synchronized with playback (moving cursor, shaded P10–P90 band); tapping the chart seeks. | M | 1 |
| FR-54 | Event cards: tapping one seeks to 1 s before the segment, plays at 0.5×, loops the segment, and shows the explanatory text and tip. | M | 1 |
| FR-55 | Event cards show the preceptor's clip of the same gesture side by side when available. | S | 1 |
| FR-56 | Controls: playback speed (0.25× / 0.5× / 1×), skeleton on/off, frame stepping. | S | 1 |
| FR-57 | Skeleton-only replay (no video) using stored frames, available on any device. | C | 1 |
| FR-58 | The student can keep the video on-device (OPFS/IndexedDB) for later replay and delete it at any time. | S | 2 |

### 5.7 Event detection

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-60 | Out-of-band frames are grouped into segments; gaps < 300 ms are merged; segments < 500 ms are discarded (both configurable, part of `pipeline_version`). | M | 1 |
| FR-61 | Severity = duration × area outside the band; top 3 deviation events are kept. | M | 1 |
| FR-62 | Up to 2 "good execution" events (long in-band segments) are included. | S | 1 |
| FR-63 | Capture-problem events (hand lost) are recorded as `quality`, never counted as technique errors. | M | 1 |
| FR-64 | Event texts come from templates in `criteria` filled with the event numbers (start, end, peak, band). No free-form generated text in Phase 1. | M | 1 |

### 5.8 Preceptor mode and reference

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-70 | Preceptors record through the same app and pipeline as students (same worker, fps, smoothing, model version). | M | 1 |
| FR-71 | Preceptor recordings store metrics, `pipeline_version`, and the video in Supabase Storage (with the preceptor's consent), to serve as demo clips. | M | 1 |
| FR-72 | `reference_values` (n, mean, sd, P10, P90) per criterion and pipeline version is recomputed automatically (database trigger) whenever a reference recording is added or removed. | M | 1 |
| FR-75 | A practice's reference comes only from its author: only the author records repetitions for it. Each recording has a required note (≤ 200 chars, editable) because the video is not stored. The author sees, edits the note of, and removes their recordings, listed for the current pipeline version with older versions behind a filter. | M | 1 |
| FR-73 | Admin can mark a preceptor clip segment as the demo clip for a criterion (`expert_clip_path`, `expert_clip_start_ms`). | S | 1 |
| FR-74 | Preceptor dashboard: class list, per-student progress, aggregated common deviations. | S | 2 |

### 5.9 Administration

| ID | Requirement | Priority | Phase |
|---|---|---|---|
| FR-80 | Preceptors create practices (title, instructions) and edit, publish, archive and delete their own; admins manage all. A new practice is a draft with the 4 default criteria (placeholder texts). Publishing needs ≥ 1 reference recording. A practice with student analyses cannot be deleted, only archived (it leaves the catalog; old results still open). Editing criteria texts: later. | S | 1 |
| FR-81 | Admin can view and export anonymized analysis data (CSV) for validation studies. | S | 2 |

---

## 6. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | A 20 s video at 12 fps is analyzed in ≤ 60 s on a mid-range Android phone (target; measure and report). |
| NFR-02 | Performance | The UI never freezes during analysis (all inference in the Web Worker). |
| NFR-03 | Compatibility | Latest Chrome (Android), Safari (iOS 17+), and desktop Chrome/Edge/Firefox. HTTPS required. |
| NFR-04 | Offline/PWA | After first load, the WASM runtime and model are served from cache. Model and WASM are self-hosted in `/public`, never from a CDN in production. |
| NFR-05 | Reproducibility | `@mediapipe/tasks-vision` version is pinned. Any change to the model, `metrics.ts`, `events.ts`, smoothing, or thresholds requires bumping `pipeline_version`. |
| NFR-06 | Privacy / LGPD | No student video leaves the device in Phase 1. Stored data: metrics, reduced series, landmarks (no images), events. Supabase project in the São Paulo region if available. |
| NFR-07 | Security | Row Level Security on all tables: students see only their own data and published practices (plus archived ones they have analyses in); preceptors write only their own practices and recordings; admins manage all; nobody writes `reference_values` directly (trigger only) and only admins write `criteria`. |
| NFR-08 | Accessibility | WCAG 2.1 AA for contrast and touch targets; status is never conveyed by color alone (icons + text). |
| NFR-09 | Fairness | Test hand detection across skin tones, with/without gloves, and for left-handed users; report detection rate per group. |
| NFR-10 | Code quality | TypeScript strict mode. `metrics.ts`, `events.ts`, `quality.ts` are pure functions with unit tests using synthetic landmarks. Schema changes only via `/supabase/migrations`. |
| NFR-11 | Licensing | No copyleft (e.g., AGPL) dependency without an explicit recorded decision. |
| NFR-12 | Localization | All UI strings in pt-BR, kept in a single place to ease future translation. |

---

## 7. User stories

Format: *As a [persona], I want [goal], so that [benefit].* Acceptance criteria use Given/When/Then. IDs map to functional requirements.

### Epic A — Onboarding and consent

**US-A1 — Sign in with institutional email** (FR-01) · M · Phase 1
As a student, I want to sign in with my UFC email, so that my results are private and linked to me.
- Given a non-UFC email, when I try to sign in, then I see an error explaining which domains are accepted.
- Given a valid UFC email, when I complete sign-in, then I reach onboarding (first time) or the practice catalog.

**US-A2 — Declare dominant hand** (FR-02, FR-03) · M · Phase 1
As a student, I want to tell the app which hand is dominant, so that feedback refers to the right hand even if I am left-handed.
- Given first sign-in, when onboarding starts, then I must choose left or right before continuing.
- Given a saved choice, when I open my profile, then I can change it, and new analyses use the new value.

**US-A3 — Understand and accept data use** (FR-04, FR-37) · M · Phase 1
As a student, I want to understand what happens with my video and data, so that I can trust the app.
- Given first use, when I reach the consent screen, then it states that my video is processed on my phone and not uploaded, and lists what is stored.
- Given I decline, then I cannot record, and I can return to the screen later.

### Epic B — Choosing and understanding a practice

**US-B1 — Browse practices** (FR-10) · M · Phase 1
As a student, I want to see a catalog of practices, so that I can pick what to train.
- Given published practices, when I open the catalog, then I see each practice with its title and, below it, its author.

**US-B2 — See what will be evaluated** (FR-11, FR-13) · M · Phase 1
As a student, I want to see the evaluation criteria before practicing, so that I know what good technique looks like.
- Given a practice, when I open it, then I see every criterion with label, explanation, and an expert demo clip if available.
- The text shown is read from `criteria`, the same records used to generate feedback.

**US-B3 — Know how to set up the camera** (FR-12, FR-24) · M · Phase 1
As a student, I want clear capture instructions, so that the analysis works on the first try.
- Given the criteria screen, then I see instructions for phone position, framing, lighting, and recommended duration.

### Epic C — Recording

**US-C1 — Record in the app** (FR-20, FR-21) · M · Phase 1
As a student, I want to record my practice inside the app with a framing guide, so that my video is suitable for analysis.
- Given camera permission, when I start recording, then I see the live preview with the framing guide.
- When I stop, then I can review, retake, or proceed to analysis.
- Given camera permission is denied, then I see how to enable it and the option to upload a file instead.

**US-C2 — Upload an existing video** (FR-20) · M · Phase 1
As a student, I want to upload a video I already recorded, so that I can use my phone's camera app or a tripod setup.
- Given a supported video file, when I select it, then it goes to analysis without being uploaded to the server.

**US-C3 — Live framing warnings** (FR-22) · S · Phase 1
As a student, I want to be warned while recording if my hands leave the frame, so that I don't waste a recording.
- Given recording is active, when no hand is detected for > 1 s, then a non-blocking warning appears.

### Epic D — Analysis

**US-D1 — Analyze without freezing my phone** (FR-30, FR-32, NFR-02) · M · Phase 1
As a student, I want to see analysis progress and keep control of the app, so that I know it is working.
- Given analysis starts, then a progress indicator updates at least once per second.
- When I tap cancel, then analysis stops within 1 s and no partial result is saved.

**US-D2 — Be told when the video is not good enough** (FR-36, FR-63) · M · Phase 1
As a student, I want to know when my video can't be evaluated and why, so that I can fix it instead of getting wrong feedback.
- Given either hand detected in < 70% of frames, then no criterion is evaluated, and I see the main cause and a retake button. Causes in Phase 1: hand never visible / hand left the frame / hand lost in frame. Low light and occlusion are not distinguished (landmarks alone cannot tell them apart), so the "hand lost" tip covers both.

### Epic E — Results

**US-E1 — See results per criterion** (FR-41, FR-43) · M · Phase 1
As a student, I want to see each criterion with my value and the expert range, so that I understand where I stand.
- Given a valid analysis, then each criterion shows status (within / below / above), my value with unit, the P10–P90 band, explanation, and tip.
- Status uses icon + text, not only color.

**US-E2 — Know what to fix first** (FR-44) · M · Phase 1
As a student, I want the most important corrections highlighted, so that I am not overwhelmed.
- Given more than 3 deviations, then only the top 3 by severity are shown as priorities; the rest remain visible below.

**US-E3 — Understand the limits of the feedback** (FR-42, FR-45) · M · Phase 1
As a student, I want to know that the feedback is a training aid, so that I interpret it correctly.
- The results screen always shows the formative-use disclaimer.
- Given reference n < 8, then a "preliminary reference" notice is shown.
- Given no reference for the analysis's `pipeline_version`, then values are shown without comparison and a notice explains why.

**US-E4 — See my history** (FR-46) · S · Phase 1
As a student, I want to see the practices I have done, so that I can go back to any result.
- Given I have evaluated analyses, then I see them newest first, each with practice, date, and "N de M critérios dentro da referência" ("Sem comparação" when no criterion had a reference); tapping one opens its results.
- Only my own analyses are listed. Recordings rejected by the quality check are not saved, so they do not appear.

**US-E5 — Track my progress** (FR-47) · S · Phase 2
As a student, I want to see my trend per practice, so that I can see if I am improving.
- Given ≥ 2 analyses of the same practice, then I see a trend chart per criterion over time.

### Epic F — Replay with markers

**US-F1 — Replay with hand skeleton** (FR-50, FR-51, FR-23) · M · Phase 1
As a student, I want to replay my video with the hand skeleton drawn on top, so that I can see what the system saw.
- Given the video is still available on the device, when I open replay, then the skeleton follows the hands without visible lag or offset, including on mirrored front-camera videos.

**US-F2 — Jump to important moments** (FR-52, FR-60–FR-62) · M · Phase 1
As a student, I want markers on the timeline where something important happened, so that I don't have to watch the whole video.
- Given events exist, then the timeline shows red, green, and gray markers at each event's peak time.
- When I tap a marker, then playback jumps to that moment and the matching event card is selected.

**US-F3 — Understand each moment** (FR-54, FR-64) · M · Phase 1
As a student, I want each marked moment explained with numbers and a correction tip, so that I know exactly what to change.
- When I open an event card, then I see what (criterion), when (time range), how much (peak value vs band), and how to fix (tip).
- The segment loops at 0.5× starting 1 s before it.
- The text is generated from the criterion template, never free-form.

**US-F4 — Compare with the expert** (FR-55) · S · Phase 1
As a student, I want to watch the preceptor doing the same gesture next to my clip, so that I can imitate the correct technique.
- Given a criterion with a demo clip, when I open its event card, then the preceptor clip plays side by side, starting at `expert_clip_start_ms`.

**US-F5 — Follow the metric while watching** (FR-53) · M · Phase 1
As a student, I want a chart that moves with the video, so that I can link the number to my movement.
- Given replay is playing, then a cursor on the chart follows playback; tapping the chart seeks the video.

**US-F6 — Control playback** (FR-56) · S · Phase 1
As a student, I want slow motion and frame stepping, so that I can study fast movements.
- Speeds 0.25×, 0.5×, 1× and frame step forward/back are available; the skeleton can be toggled.

**US-F7 — Replay without the video** (FR-57) · C · Phase 1
As a student, I want to replay just the hand skeleton when the video is no longer on my phone, so that I can still review old attempts.
- Given an old analysis with stored frames and no local video, then replay shows the animated skeleton with the same markers and cards.

**US-F8 — Keep or delete my video on the device** (FR-58) · S · Phase 2
As a student, I want to keep my video on my phone for later and delete it whenever I want, so that I control my data.

### Epic G — Preceptor and reference

**US-G1 — Record as a preceptor** (FR-70, FR-71) · M · Phase 1
As a preceptor, I want to record my technique with the same app, so that the reference reflects the same capture conditions as students.
- Given role `preceptor`, then I can record repetitions of a practice I created, never of another preceptor's practice.
- Each recording stores metrics, `pipeline_version`, a required note describing it, and (later, with my consent) the video.
- I can list my recordings of a practice, edit their notes, and remove them.

**US-G2 — Build the reference** (FR-72) · M · Phase 1
As a preceptor, I want the reference to update as soon as I save or remove a repetition, so that student comparisons always use my current recordings.
- When a recording is saved or removed, then `reference_values` stores n, mean, sd, P10, P90 for each criterion of that practice, using only recordings with that pipeline version.

**US-G3 — Choose demo clips** (FR-73) · S · Phase 1
As an admin, I want to pick the best preceptor segment for each criterion, so that students see a clear example.

**US-G4 — Follow my students** (FR-74) · S · Phase 2
As a preceptor, I want to see my class's progress and most common deviations, so that I can focus in-person teaching where it matters.

### Epic H — Administration and research

**US-H1 — Manage practices** (FR-80) · S · Phase 1
As a preceptor, I want to create and manage my own practices, so that students can train on them against my reference.
- Given a display name in my profile, when I create a practice, then it starts as a draft visible only to me (and admins), with the default criteria.
- Given ≥ 1 reference recording, then I can publish it; students see it in the catalog with my name.
- Given student analyses exist, then I can archive it but not delete it.
- Editing criteria texts, templates, and tips comes later (admins via SQL meanwhile).

**US-H2 — Export data for validation** (FR-81) · S · Phase 2
As a researcher, I want to export anonymized results, so that we can measure agreement between the system and preceptor OSATS ratings.

---

## 8. Data contracts (Phase 1)

```ts
type Hand = "dominant" | "non_dominant";
type MetricKey = "hand_orientation" | "thumb_index_dist";

type FrameResult = {
  tMs: number;
  hands: Array<{
    hand: Hand;                       // mapped from MediaPipe handedness + profile
    img: Array<{ x: number; y: number }>;   // 21 normalized 2D points (overlay)
    world: Array<{ x: number; y: number; z: number }>; // 21 points, meters (metrics)
    score: number;
  }>;
};

type AnalysisPayload = {
  practiceId: string;
  pipelineVersion: string;
  quality: { detectedRatio: number; fps: number; durationMs: number; issues: string[] };
  summaries: Record<`${MetricKey}:${Hand}`, number | null>; // mapped to criteria server-side
  series: Record<`${MetricKey}:${Hand}`, Array<[tMs: number, value: number]>>; // reduced
  events: AnalysisEvent[];
  framesPath?: string;               // stored landmarks for skeleton replay
};

type AnalysisEvent = {
  criterionId: string;
  kind: "deviation" | "good" | "quality";
  status?: "low" | "high";
  startMs: number; endMs: number; peakMs: number;
  peakValue: number;
  severity: number;
};
```

Tables (see `CLAUDE.md` for the full sketch): `profiles`, `practices`, `criteria` (incl. `event_template_low/high`, `tip_low/high`, `expert_clip_path`, `expert_clip_start_ms`), `expert_recordings`, `reference_values`, `analyses` (incl. `frames_path`), `analysis_results`, `analysis_events`.

---

## 9. Definition of Done (per story)

- Acceptance criteria pass on Android Chrome and iOS Safari.
- Pure CV/metrics/events code has unit tests; new thresholds are config values, not literals.
- RLS policies cover any new table.
- UI strings in pt-BR; no status conveyed by color alone.
- If CV behavior changed: `pipeline_version` bumped and noted in the changelog.

## 10. Open questions

1. Does `@mediapipe/tasks-vision` work in a module worker under Next.js, or is a classic worker / workaround needed? (Test first.)
2. Hand detection failure rate with gloves and instrument occlusion — does RTMPose need to come earlier?
3. Final criteria list for suturing and incision (to be defined with preceptors).
4. Hosting: Vercel + Supabase Cloud vs UFC servers.
5. Exact consent texts and retention policy (to be reviewed with the university).
6. Project name (working name: Quiral).
