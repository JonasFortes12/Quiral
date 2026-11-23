# AGENTS.md — Quiral working brief

Working brief for coding agents (Claude Code) on this repository. It consolidates the
project context, the decisions taken so far, what is already implemented and verified,
and the **current milestone** with its tasks.

**Sources of truth:** `CLAUDE.md` (architecture, CV pipeline, data model, principles) and
`REQUIREMENTS.md` (FR/NFR, user stories). This file summarizes them and records decisions
taken after they were written. If this file and those two disagree, **stop and ask** —
do not pick one silently. When a decision changes either spec, propose the exact text to
update.

Last updated: 2026-11-22 (`main` at `640b0b4` + M1 tasks 0–9, task 9 uncommitted at time of writing).

---

## 1. Project in one paragraph

Quiral (working name) is a phone-first web app (PWA) where UFC medical students record
themselves practicing basic surgical techniques on a simulator and get an **automatic,
explainable, formative** assessment of hand technique computed by computer vision and
compared with a reference recorded by UFC preceptors. Phase 1 (POC): suturing, one gesture
per recording; metrics **hand orientation** and **thumb–index distance**, per **dominant /
non-dominant** hand; **all video processing on the student's device** (the student's video
never leaves the phone).

## 2. Non-negotiable rules (apply to every change)

- **Explainable:** every result shows criterion, measured value, reference band (P10–P90),
  status and guidance. Feedback text comes **only from templates in `criteria`** — never
  free-form generated text. No black-box single score.
- **Formative language** in the UI, never pass/fail wording.
- **LGPD:** in Phase 1 the **student's video is never uploaded**. Only metrics, reduced
  series, landmarks (no images) and events go to Supabase. Preceptor videos may be stored
  only with consent (FR-71).
- **Reproducibility:** student and reference values must come from the **same
  `pipeline_version`**. Any change to the model, MediaPipe version, `metrics.ts`,
  `orientation.ts`, `assign-hands.ts`, smoothing, sampling fps or thresholds ⇒ bump
  `PIPELINE_VERSION` in `lib/cv/pipeline-version.ts` and recompute the reference.
- **Domain uses dominant / non-dominant**, never left/right after hand assignment.
- **Database changes only as SQL migrations** in `supabase/migrations/`, and **every table
  ships with its RLS policies in the same migration**.
- **Pure, tested CV code:** metrics, hand assignment, quality and events are pure functions
  with Vitest unit tests on synthetic data. New thresholds are named constants, not literals.
- **TypeScript strict** (`strict` + `noUncheckedIndexedAccess`), no `any` without a written
  justification. Code, identifiers, comments and docs in **English**; UI strings in
  **Brazilian Portuguese**, kept in one place (NFR-12).
- **Dependencies:** state name, license and why before adding. **No copyleft (AGPL, GPL)**
  without an explicit recorded decision. Pin versions that affect measured values (no `^`).
- **Do not invent library APIs** (MediaPipe, Next.js, Supabase). Check the installed
  version's types or official docs first. Flag anything browser-dependent (Safari/iOS) as
  "needs on-device test".
- **Work in small, reviewable steps.** The project owner reviews every change. Before
  finishing a step, run: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## 3. Stack and versions (as installed)

| Item | Version / note |
|---|---|
| Node | 24 (`.nvmrc`, `engines >=24`) |
| Next.js | 16.4.6, App Router, Turbopack; `cacheComponents: true`, `partialPrefetching: true` |
| React | 19.3.0 |
| `@mediapipe/tasks-vision` | **1.2.3, pinned** (Apache-2.0) |
| Hand model | `hand_landmarker.task`, float16, **version 1** (pinned URL `.../float16/1/...`), SHA-256 in `pipeline-version.ts` |
| Tailwind | 4.3.3 |
| Vitest | 5.1.0 (MIT), config `vitest.config.mts`, `environment: node` |
| `@types/node` | ^24 (required by Vitest 5 peer range) |
| `@supabase/supabase-js` | ^2.119.2 (MIT) |
| `@supabase/ssr` | ^0.12.7 (MIT) — cookie sessions for App Router |
| Supabase CLI (`supabase`, dev) | **3.2.0, pinned** (MIT); `supabase/config.toml`, local Postgres 17 |

## 4. Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-11-16 | MediaPipe runs in a **classic** Web Worker: `new Worker(new URL("./worker.ts", import.meta.url))` **without** `{ type: "module" }`; `FilesetResolver.forVisionTasks(url, false)` (classic WASM loader via `importScripts`). | Turbopack (Next ≥ 16.2) boots workers from a classic entrypoint. **Validated on Android Chrome**; iOS Safari not yet tested. |
| 2026-11-16 | WASM and model **self-hosted** in `/public` (WASM copied on `postinstall`, model committed). Model URL pinned to version `1`, not `latest`. | NFR-04, reproducibility. |
| 2026-11-16 | Worker created only inside `useEffect` in a `"use client"` component; `dynamic(..., { ssr: false })` not required. | Effects never run on the server. |
| 2026-11-16 | **One fresh worker per analysis**; cancel = `worker.terminate()`. | VIDEO-mode tracking state must not leak between videos; instant cancel (US-D1). |
| 2026-11-16 | One request in flight at a time (backpressure by construction). | `CLAUDE.md` Web Worker rules. |
| 2026-11-16 | Frames analyzed at **native video resolution**; no downscale yet. | Downscaling changes landmarks ⇒ pipeline change. Performance work postponed. |
| 2026-11-16 | **Hand assignment = option C:** trust MediaPipe labels when consistent; when both hands get the same label, resolve by wrist proximity to the last known positions; with no history, the more confident label wins. | Real video showed frames with two hands both labeled `Left`. |
| 2026-11-16 | Dominant hand is **declared by the user** (profile), never inferred. | FR-02/03. |
| 2026-11-16 | Incision videos are used **only as test footage**; the POC practice stays **suturing**. | Spec unchanged. |
| 2026-11-16 | Smoothing = **time-window moving median**, ±200 ms (≈5 samples at 12 fps). Summary = median of the smoothed series over the whole recording. | FR-34/35; time window avoids mixing samples across gaps. |
| 2026-11-16 | Thumb–index distance uses **world landmarks (3D)**. | Less perspective distortion. |
| 2026-11-20 | **Go straight to Supabase** for preceptor reference and comparison (no local JSON stage). | Time constraints. |
| 2026-11-21 | `allowedDevOrigins` read from `ALLOWED_DEV_ORIGINS` (comma-separated, `.env.local`). | LAN IP changes; no hard-coded IP. |
| 2026-11-21 | `PIPELINE_VERSION` bumped to `poc-0.2.0` when adding `orientation.ts`. | Rule: metric code change ⇒ bump. No reference recorded yet. |
| 2026-11-21 | Quality gate applies **per hand**: not evaluable if either hand is detected in < 70% of frames; `detectedRatio` = worse hand. Version → `poc-0.3.0`. | Every criterion is per hand; a one-hand video has no data for half the criteria. |
| 2026-11-21 | Issue codes `hand_not_found`, `hand_left_frame` (gap next to a hand touching the image edge, margin 0.05), `hand_lost` (other gaps). Lighting and occlusion are **not distinguished**: both map to `hand_lost`, whose tip mentions both. | Landmarks alone cannot tell low light from occlusion; brightness would need pixel analysis in capture. |
| 2026-11-22 | Supabase: cloud project in `sa-east-1` + **local stack** via CLI/Docker for migrations and RLS checks. Keys: **publishable** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) only; legacy `anon`/`service_role` not used (deprecated end of 2026); secret key not needed in M1. | NFR-06; free resets while developing schema. |
| 2026-11-22 | ~~Sign-in = 6-digit email code~~ **Superseded the same day.** | Email delivery: the built-in service only sends to team members (2/h) and template editing needs custom SMTP; Brevo SMTP with a Gmail sender did not work. |
| 2026-11-22 | Sign-in = **email + password**, **email confirmation off** (cloud: Sign In / Providers → Email). No auth emails at all in M1. | No working SMTP and no own domain. |
| 2026-11-22 | Domain restriction = **Before User Created** Postgres hook reading `allowed_email_domains` (exact domain match, admin-editable, readable by anon for the login hint). Initial list: `alu.ufc.br` only (preceptors on `ufc.br` must be added by an admin). Hook error message is a code (`email_domain_not_allowed`) mapped to pt-BR in the UI. | FR-01 server-side enforcement; configurable list. |
| 2026-11-22 | `profiles.role` protected by **column privileges** (users may update only `dominant_hand`), plus RLS own-row policies. Profiles created by an `auth.users` trigger. Role changes via SQL by an admin in M1. | Simple and testable; no trigger logic for role checks. |
| 2026-11-22 | RLS proven with **pgTAP** tests in `supabase/tests/` (`npx supabase test db`). | DoD 7: tests prove RLS. |
| 2026-11-22 | Students **cannot insert** `analyses`/`analysis_results`: only read and delete their own (delete cascades). `submit_analysis` (task 8) will write them. **Nobody** (not even admins) writes `reference_values` directly: only `recompute_reference`. | A student must not be able to write their own classification; one place for each rule. |
| 2026-11-22 | Task 9 shortcuts: `mirrored: false` for all uploads (rear camera per protocol); preceptor/admin pages use the single M1 practice (no picker); FR-44 (highlight ≤ 3 deviations) not implemented — not in the M1 DoD. | Smallest M1; each marked `shortcut:` in code where applicable. |
| 2026-11-22 | Preceptors save each evaluable repetition **explicitly** (button); students' evaluable analyses are submitted automatically. | A preceptor can discard a badly performed repetition before it enters the reference. |
| 2026-11-22 | Percentiles = `percentile_cont` (linear interpolation; = NumPy default, Excel PERCENTILE.INC); sd = sample sd (null when n = 1); bounds inclusive (`low` < P10, `high` > P90); z null when sd null or 0; criteria with no values get no reference row. | FR-41/72; reproducible in notebooks. |
| 2026-11-22 | `reference_values.n_experts` (distinct preceptors) stored next to `n` (repetitions). **Reference is "preliminary" when `n_experts ≤ 5`** (CLAUDE.md rule), not n < 8. | Validity depends on how many preceptors the reference represents, not on repetitions. |
| 2026-11-22 | `submit_analysis(payload)` (REQUIREMENTS §8 updated) takes summaries keyed `"metric:hand"` (computeAnalysis output) and maps them to criteria server-side; rejects non-evaluable analyses; `student_id` from the session. `recompute_reference` admin-only, replaces that version's rows. Both `security definer` with a caller check and `search_path = ''`. | Client never handles criterion ids; server does not trust the client gate. |
| 2026-11-22 | `expert_recordings` accepts only `quality.evaluable = true` (check constraint); preceptors (and admins) insert/read/delete their own, admins read all. | Bad captures must never enter the reference. |
| 2026-11-22 | Criteria texts live **in the migration** (required app data, reaches the cloud with `db push`), flagged `texts_reviewed = false` until preceptors review them. | FR-13 single source; seed.sql runs only locally. |
| 2026-11-22 | Local stack runs only db, auth, rest, kong, Mailpit, Studio (+pg_meta). `realtime`, `storage`, `edge_runtime`, `analytics` disabled in `supabase/config.toml` (≈ 960 MB less). Re-enable `storage` with preceptor video upload, `realtime` in Phase 3. Cloud project unaffected. | Not used in M1; lighter dev machine. |
| 2026-11-22 | CLI 3.x: `db push` and `gen types` target the **local** DB by default; cloud needs `--remote`. | Verified with `--help` of the installed CLI. |
| 2026-11-22 | `cacheComponents`: anything reading the Supabase session (cookies) must render inside `<Suspense>` and must **never** be inside `"use cache"` (shared cache). Session refresh goes in `proxy.ts` with `getClaims()` (Supabase docs; Next 16 renamed middleware → proxy). | Next 16 bundled docs (`getting-started/caching`) and Supabase SSR docs. |

## 5. What is implemented (main @ `640b0b4` + M1 tasks 0–9)

```
lib/cv/
  pipeline-version.ts    PIPELINE_VERSION "poc-0.3.0", MediaPipe version, model hash,
                         asset paths, ANALYSIS_FPS = 12, SMOOTHING_HALF_WINDOW_MS = 200,
                         MIN_DETECTED_RATIO = 0.7
                         (version-match test vs installed @mediapipe/tasks-vision)
  worker-protocol.ts     message types main ⇄ worker; RawHand (MediaPipe label, img, world)
  worker.ts              HandLandmarker in VIDEO mode, CPU delegate, numHands 2,
                         strict timestamp check, bitmap.close() in finally
  create-hand-worker.ts  worker factory (literal new URL pattern; classic worker)
  hand-worker-client.ts  one-in-flight client: init(), detect(), terminate()
  video-frames.ts        loadVideoFile() via object URL; grabFrameAt() = seek + createImageBitmap
  sampling.ts            sampleTimes(durationS, fps) → index, timeS, integer timestampMs
  analyze-video.ts       analysis loop: fresh worker, progress, AbortSignal, timings
  types.ts               BodySide, Hand, FrameResult (REQUIREMENTS §8 contract)
  assign-hands.ts        assignHands() → domain FrameResult[] + conflict stats;
                         imageChirality(hand, { dominantHand, mirrored })       (11 tests)
  metrics.ts             thumbIndexDistance, extractSeries, movingMedian, median,
                         summarize, LM indices                                    (14 tests)
  orientation.ts         handOrientation(world, chirality): palm normal vs CAMERA_AXIS,
                         degrees 0–180; axis sign confirmed on device (task 2)   (7 tests)
  quality.ts             assessQuality(assigned, { fps, durationMs }) → per-hand ratios,
                         issues (main cause first), evaluable                   (9 tests)
  compute-analysis.ts    computeAnalysis(rawFrames, { dominantHand, mirrored, fps,
                         durationMs }) → pipelineVersion, quality, summaries, smoothed
                         series per "metric:hand". Same function for students and
                         preceptors (FR-70)                                     (4 tests)
  types.ts               + MetricKey, MetricHandKey
lib/strings.ts           all pt-BR UI strings (NFR-12), incl. quality retake tips
lib/supabase/            env.ts, client.ts (browser), server.ts (per request), database.types.ts
                         (generated: npx supabase gen types)
proxy.ts                 refreshes session (getClaims), redirects signed-out users to /login
                         (public: /login, /dev/*); skips static and MediaPipe assets
app/login, app/profile   email + password sign-in/sign-up; dominant-hand onboarding/edit
app/page.tsx             home: practice list (FR-10), preceptor/admin links by role
app/practices/[slug]     criteria screen from `criteria` (FR-11/12); /analyze: upload →
                         analyze → quality gate → submit_analysis → /analyses/[id]
app/analyses/[id]        results screen (DoD 4, 5): status icon + text, value, P10–P90,
                         explanation, feedback + tip; disclaimer; preliminary notice
app/preceptor            preceptor mode: analyze → explicit save to expert_recordings
app/admin                reference table for PIPELINE_VERSION + recompute button
components/              video-analyzer (shared student/preceptor pipeline, FR-70),
                         quality-gate (retake tips)
lib/supabase/session.ts  getSessionProfile(): session + profile, redirects to /login or /profile
lib/format.ts            pt-BR value formatting per metric
supabase/migrations/     20261122142052_auth_profiles.sql: profiles, allowed_email_domains,
                         is_admin(), new-user trigger, Before User Created hook
                         20261122191952_m1_schema.sql: practices, criteria (+ seed: 1 practice,
                         4 placeholder criteria), expert_recordings, reference_values,
                         analyses, analysis_results, my_role(); RLS on all
                         20261122195550_m1_functions.sql: recompute_reference(),
                         submit_analysis(), reference_values.n_experts
supabase/tests/          pgTAP: auth_profiles (17), m1_schema (28), m1_functions (30)
                         — npx supabase test db
lib/supabase/contract.test.ts  DB enums == pipeline types (checked by typecheck)
app/page.tsx                 minimal pt-BR home
app/dev/mediapipe/page.tsx   dev-only test page: upload video → analyze → diagnostics,
                             dominant-hand / mirrored inputs, quality, medians per hand
                             (all from computeAnalysis)
scripts/copy-mediapipe-wasm.mjs   postinstall copy of WASM to public/mediapipe/wasm
```

### Verified results

- `npm test`: 47 passing. `npx supabase test db`: 75 passing. `npm run typecheck`, `npm run lint`, `npm run build`: clean.
- Android Chrome (real phone): model load ≈5.1 s cold, ≈0.6–0.8 s cached.
- 16 s video (192 frames @ 12 fps): ≈281 ms/frame = **146 ms inference + 133 ms capture
  (seek + bitmap) + ~2 ms messaging**. Projection for a 20 s video ≈ 67 s in dev mode
  (NFR-01 target ≤ 60 s; production build and phone model not yet recorded). **No
  optimization now** (owner decision).
- Hands detected in 100% of frames; MediaPipe label conflicts 3/192 (2 resolved by
  tracking, 1 by score).
- Thumb–index distance (dominant hand): **pinch ≈ 0.13, "L" shape ≈ 0.93** → validated.

## 6. Current milestone — M1: first end-to-end evaluation with Supabase

**Goal:** a student video produces, per criterion, the measured value, the preceptor
reference band and a server-side classification, all persisted in Supabase under the same
`pipeline_version`, and shown on a minimal results screen.

**Definition of done for M1**

1. A user with role `preceptor` analyzes repetitions of the practice in the app; each
   repetition stores its summary metrics and `pipeline_version` in `expert_recordings`.
2. An admin triggers recomputation; `reference_values` gets n, mean, sd, P10, P90 per
   criterion **for that `pipeline_version` only** (FR-72, US-G2).
3. A student analyzes a video; the client sends the payload (no video) and the **comparison
   runs in Postgres** (RPC), writing `analyses` + `analysis_results` with `status`
   (`low` | `within` | `high`) and `z` (FR-40/41).
4. If no reference exists for the analysis's `pipeline_version`, results show values with
   a "reference unavailable" notice instead of comparing (FR-42).
5. Results screen lists every criterion: label, value + unit, P10–P90 band, status with
   **icon + text**, explanation and tip from `criteria`; formative disclaimer; "preliminary
   reference" notice when `n_experts ≤ 5` (distinct preceptors) (FR-43, FR-45, US-E1, US-E3).
6. Analyses with < 70% frames with hands are **not evaluated** and show a retake tip
   (FR-36, US-D2).
7. RLS: students see only their own rows; only admins write `criteria` and
   `reference_values` (NFR-07). Tests/checks prove it.

**Out of scope for M1:** replay and events (FR-50–64), charts (optional, see task 10),
in-app recording (upload is enough), PWA/offline, preceptor dashboard, performance work,
preceptor video upload to Storage (allowed later with consent).

### Tasks, in order

Each task is one reviewable step. Do not start the next before the current one passes
`npm test`, `npm run typecheck`, `npm run lint` (and `npm run build` when UI changes).

**0. Housekeeping (small, do first)** — ✅ done 2026-11-21
- `package.json`: `"typecheck": "next typegen && tsc --noEmit"` — on a clean clone `tsc`
  fails with `Cannot find name 'LayoutProps'` (generated type). Verified fix.
- `eslint.config.mjs`: add `"public/mediapipe/**"` to `globalIgnores` — the generated WASM
  JS currently yields 8 errors / 524 warnings; project code is clean.
- Rename the worker message alias `FrameResult` in `hand-worker-client.ts` (and its uses in
  `analyze-video.ts`) to `WorkerFrameResult`, so `FrameResult` means only the domain type
  in `types.ts`.
- Add a test asserting `MEDIAPIPE_TASKS_VISION_VERSION` equals the installed
  `node_modules/@mediapipe/tasks-vision/package.json` version.
- `app/layout.tsx`: `lang="pt-BR"`, real title/description; replace template `app/page.tsx`
  and `README.md`.
- Optional: read `allowedDevOrigins` from an env var instead of a hard-coded LAN IP.

**1. Hand orientation metric** — ✅ done 2026-11-21 (dev page shows medians; axis
sign pending task 2) — new `lib/cv/orientation.ts` + tests, and
`imageChirality(hand, { dominantHand, mirrored })` in `assign-hands.ts`.
- Palm normal `n = (lm5 − lm0) × (lm17 − lm0)` on **world** landmarks; for a right hand it
  points out of the palm.
- Flip `n` when the hand's **image chirality** is left. Chirality = the side the hand
  *looks like* in the analyzed image: body side (from dominant hand) inverted if the image
  is mirrored. It is constant for a whole recording.
- Value = angle in degrees (0–180) between `n` and the camera viewing axis
  `CAMERA_AXIS = (0, 0, +1)` (MediaPipe z grows away from the camera). Clamp the cosine to
  [−1, 1]. Return `null` for missing landmarks or a near-zero normal (named threshold).
- Expected: palm facing the camera ≈ 180°; palm facing away ≈ 0°; edge-on ≈ 90°;
  invariant to in-plane rotation; a mirrored (left) hand with chirality `left` gives the
  same angle as the original right hand; `imageChirality` flips with `mirrored`.
- The axis sign is an **assumption to calibrate on video** (see task 2). If inverted, flip
  `CAMERA_AXIS` and the two affected tests.
- Show dominant / non-dominant orientation medians on the dev page.

**2. Calibration and capture protocol (owner, on device)** — ✅ done 2026-11-21: axis sign
confirmed (palm down 30°, palm up 142°, edge-on 113°; rear camera top-down, ~30 cm,
handheld). Recorded in `CLAUDE.md`. Stand vs handheld still open.
- With the camera in the practice position (proposed: rear camera, top-down), record
  palm down / palm up / edge-on with the right hand. Expected ≈0° / ≈180° / ≈90°.
- Record the result and the camera setup in `CLAUDE.md` (Metrics + Open decisions).
  Students and preceptors must film the same way, or orientation is not comparable.

**3. Quality check** — ✅ done 2026-11-21 — `lib/cv/quality.ts` + tests (pure).
- Input: worker frames + assignment stats. Output: `detectedRatio`, per-hand detection
  ratio, label conflicts, `fps`, `durationMs`, `issues: string[]`, `evaluable: boolean`.
- Rule: not evaluable if hands detected in < `MIN_DETECTED_RATIO` (0.70, named constant,
  part of the pipeline). Issue codes map to pt-BR retake tips (framing, lighting,
  occlusion) in the UI strings module.

**4. Single pipeline function** — ✅ done 2026-11-22 — e.g. `lib/cv/compute-analysis.ts` + tests.
- `computeAnalysis(rawFrames, { dominantHand, mirrored, fps }) → { pipelineVersion,
  quality, summaries: Record<"metric:hand", number | null>, series (reduced) }`.
- Move the assignment/metric code out of the dev page `<Summary>` into this function.
  **The same function is used for students and preceptors** (FR-70).
- Payload shape follows `REQUIREMENTS.md` §8 (`AnalysisPayload`), minus events for M1.
- Add dominant-hand and mirrored inputs to the dev page (no more hard-coded `right`/`false`).

**5. Supabase setup** — ✅ done 2026-11-22 (owner: create cloud project, `login`, `link`)
- Before installing, confirm current packages and APIs in the official docs (likely
  `@supabase/supabase-js` and `@supabase/ssr`, both MIT — verify). Supabase CLI for local
  dev and migrations (`supabase/` folder). Project region: São Paulo if available (NFR-06).
- Env vars in `.env.local` (never committed); document required keys in README.
- Check how `cacheComponents` interacts with authenticated server data fetching; keep
  data access explicit and per-request.

**6. Auth and profiles** (FR-01–03) — ✅ done 2026-11-22 (email + password; cloud: hook on,
Confirm email off — see README)
- Supabase Auth restricted to UFC institutional domains (configurable list). Verify in the
  Supabase docs which mechanism enforces this server-side (e.g. an auth hook); client-side
  checks alone are not enough.
- `profiles (user_id, role, dominant_hand, ...)`, role `student | preceptor | admin`,
  default `student`; admin/preceptor assigned via SQL for M1. Onboarding asks dominant hand.
- RLS: a user reads/updates only their own profile and cannot change their own `role`.

**7. Schema migration for M1** (tables from `CLAUDE.md`, with RLS in the same migration) — ✅ done
2026-11-22 locally; cloud: `npx supabase db push --remote`
- `practices`, `criteria` (incl. `metric`, `hand`, `label`, `explanation`, `unit`,
  `feedback_low`, `feedback_high`, `tip_low`, `tip_high`; event/clip columns may be added
  now as nullable), `expert_recordings`, `reference_values`, `analyses`,
  `analysis_results`. `analysis_events` can wait for replay.
- Seed: one practice (suturing, instrument tie, one gesture per recording) and 4 criteria
  = {`hand_orientation`, `thumb_index_dist`} × {`dominant`, `non_dominant`}. Texts are
  **placeholders to be reviewed by preceptors** — mark them as such.
- Policies: students CRUD only their `analyses`/`analysis_results` (results written by the
  RPC, not directly); preceptors insert their own `expert_recordings`; everyone
  authenticated reads `practices`/`criteria`/`reference_values`; only admins write
  `criteria`/`reference_values`.

**8. Server-side functions** (SQL, versioned in migrations, tested) — ✅ done 2026-11-22 locally;
cloud: `npx supabase db push --remote`
- `recompute_reference(practice_id, pipeline_version)` — admin only; aggregates
  `expert_recordings` of that version into `reference_values` (n, mean, sd, P10, P90).
  Use percentile semantics consistently and document them.
- `submit_analysis(payload)` — inserts `analyses`, classifies each summary against
  `reference_values` of the **same** `pipeline_version` (`low` < P10, `high` > P90, else
  `within`; `z = (value − mean) / sd`, null-safe when sd = 0 or n too small), writes
  `analysis_results`, returns them. No reference ⇒ store values with null status.
- Check `SECURITY DEFINER` vs `INVOKER` choices explicitly and set `search_path`.

**9. App flows (minimal UI, pt-BR strings in one module)** — ✅ done 2026-11-22 (server pages and
DB calls verified e2e on the local stack; on-device analysis in the browser not yet tested by an agent)
- Preceptor mode: upload repetition → analyze on device → save to `expert_recordings`.
- Admin action (can be a simple protected page or SQL for M1): recompute reference.
- Student flow: criteria screen from `criteria` (FR-11) → upload → analyze (progress,
  cancel) → quality gate → submit → results screen (DoD item 5).

**10. Optional for M1:** metric time series chart with shaded P10–P90 band (Recharts, MIT —
confirm license/version before adding).

## 7. Known risks and open questions

- **iOS Safari not tested:** classic worker, OffscreenCanvas/WebGL in worker, `seeked`
  timing (may need `requestVideoFrameCallback` after seek), video loading after user
  gesture, HEVC `.mov` decoding on Android.
- **Performance:** ≈ 67 s projected for 20 s video in dev on the test phone (target ≤ 60 s).
  Levers when allowed: downscale frames before transfer, GPU delegate — both change
  values ⇒ pipeline bump; WebCodecs instead of seeking (complex).
- **Orientation depends on camera placement** — capture protocol must be fixed before
  recording preceptors.
- **Instrument occlusion** (needle driver, scalpel) may hide fingertips; MediaPipe then
  *estimates* positions. Watch thumb–index values on real practice videos.
- **Single-hand label flips:** in the palm-up calibration clip MediaPipe labeled the right
  hand `Left` in 2/70 frames (a right palm up resembles a left palm down). With one hand in
  frame there is no conflict, so the frame goes to the wrong hand with the wrong chirality
  (orientation reads ≈ 180° − true value). Possible fix: wrist-position continuity for
  single-hand frames too. Watch on real two-hand practice videos.
- **Email ownership not verified (M1):** with confirmation off, anyone can sign up with any
  `@alu.ufc.br` address without access to its inbox, and there is no self-service password
  reset. Acceptable for a POC with known testers; before a class pilot restore email
  (own domain + SMTP, e.g. Resend) and turn confirmation back on.
- **Unknown slug returns HTTP 200:** `notFound()` runs inside a streamed Suspense boundary, so
  the not-found UI renders but the status is already 200. Harmless for users; fix if SEO or
  monitoring ever needs real 404s.
- **Label conflicts with no history** (start of video) are resolved by score, the weakest
  rule. Possible improvement: a backward pass. Only if it shows up in data.
- **Frame errors abort the whole analysis** (deliberate for the POC).
- WASM module variant (`vision_wasm_module_internal.*`) is still copied; remove it after
  iOS confirms the classic path works (≈15 MB less).
- Reference with ≤ 5 preceptors is preliminary; target 8–10 with several repetitions each.

## 8. Pending updates to `CLAUDE.md`

- Model URL: `.../float16/1/hand_landmarker.task` (pinned), not `latest`.
- Web Worker: replace the "Known risk: module workers" item with the validated classic
  worker decision (section 4 above); iOS Safari still to be tested.
- `dynamic(..., { ssr: false })` is optional when the worker is created only in effects.
- Handedness: per-frame labels are not reliable; assign by temporal continuity before
  mirroring and dominant-hand mapping.
- Consider committing `CLAUDE.md` and `REQUIREMENTS.md` to the repository root so agents
  read them alongside this file.

## 9. Commands

```bash
npm install            # also copies MediaPipe WASM (postinstall)
npm run dev            # dev page: /dev/mediapipe
npm test               # Vitest (pure CV functions)
npm run typecheck      # next typegen && tsc --noEmit
npm run lint
npm run build
npx supabase test db   # database tests (local stack running)
```

Phone testing over LAN: set `ALLOWED_DEV_ORIGINS=<notebook IP>` in `.env.local` and restart
`npm run dev` (dev only). Check the IP with `ip -4 addr`; it can change between sessions. Camera access (later) requires HTTPS — use a tunnel or a preview deploy.
