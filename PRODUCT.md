# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Medical students at UFC (primary).** They practice basic surgical technique on a synthetic skin pad and want to know, criterion by criterion, how their hands compare with UFC preceptors. They use the app on their own phone, at a bench, often without a preceptor present. During capture the phone is held or propped above the pad (rear camera, top-down, about 30 cm); hands may be gloved and busy, so the screen is read at arm's length, in short glances, between attempts.
- **Preceptors (UFC School of Medicine).** They record repetitions of the same practice with the same app and the same pipeline, to build the reference students are compared against. Occasional users, comfortable with the technique, not with the app.
- **Admin (project team).** Recomputes the reference per `pipeline_version` and, next, curates which preceptor recordings enter it. Uses the same phone-first UI; the reference table must still be readable on a phone.

## Product Purpose

Quiral gives formative, explainable feedback on surgical hand technique from a phone video. For each criterion it shows the measured value, the preceptors' P10–P90 band, a status (within / below / above), what the criterion means, and how to correct it. It exists so students can train with specific feedback when no preceptor is watching, without a black-box score.

Success in Phase 1 (POC): a student gets from video to a result they understand without help; every number on screen can be traced to a criterion and a reference; nobody reads the result as a grade.

## Positioning

The video is analyzed on the student's own phone and never leaves it, and every result is a measured value placed against a band recorded by UFC preceptors with the same app, capture setup and `pipeline_version`. Feedback text comes from reviewed templates in the `criteria` table, never from free-form AI text.

## Operating Context

- Flow implemented today (M1): sign in with a UFC institutional email → set dominant hand (onboarding) → home with the practice list → criteria screen (what will be evaluated, how to record) → choose a video recorded with the phone's camera app → on-device analysis with progress and cancel → quality gate (retake tips) or automatic submission → results screen.
- Preceptor mode: same analyzer, then an explicit "save repetition to the reference". Admin: reference table for the current `pipeline_version` and a recompute button.
- Analysis takes roughly a minute on a mid-range Android phone (≈5 s cold model load, then ≈0.28 s per analyzed frame at 12 fps). The progress state is a screen people actually wait on.
- Capture protocol: rear camera, top-down, ~30 cm, both hands fully in frame. Stand vs. handheld is still open.
- In-app recording, live framing warnings, replay with markers, charts, history and the catalog with status are specified but not implemented yet.

## Capabilities and Constraints

- Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript strict, Tailwind CSS 4 (`@theme` in `app/globals.css`), Supabase. No component library yet.
- All UI strings in Brazilian Portuguese, in one module: `lib/strings.ts`. Code and docs in English.
- The student's video never leaves the device in Phase 1. Only summaries, quality info and reduced series are sent.
- Results are per criterion = `metric × hand`. Phase 1 metrics: hand orientation (degrees, 0° palm down to 180° palm up) and thumb–index distance (ratio normalized by palm size, unitless).
- The domain uses dominant / non-dominant hand, never left/right in results. Left-handed users are supported from day one.
- No aggregated score, percentage or ranking anywhere (Phases 1 and 2).
- At most 3 deviations highlighted as priorities (FR-44, not implemented yet).
- Undecided: final product name (working name Quiral); use of UFC marks; hosting; criteria texts (placeholders, `texts_reviewed = false`); dark theme (see DESIGN.md).

## Brand Commitments

- Working name "Quiral". No logo, no brand assets.
- Voice: plain Brazilian Portuguese, second person ("você"), sentence case, formative. Never failure language ("erro", "reprovado", "incorreto", "nota").
- Institutional context: UFC School of Medicine. Do not use UFC logos or marks until permission is recorded.

## Evidence on Hand

- Real UI strings: `lib/strings.ts`.
- Real screens: `app/login`, `app/profile`, `app/page.tsx`, `app/practices/[slug]`, `app/practices/[slug]/analyze`, `app/analyses/[id]`, `app/preceptor`, `app/admin`; shared `components/video-analyzer.tsx`, `components/quality-gate.tsx`.
- Visual reference for this system: `docs/design/mock.html` (all implemented screens and states).
- Absent, and must not be fabricated: logo, photography, illustrations, preceptor clips, student testimonials, effectiveness claims or statistics, real reference values (any number in mocks is illustrative), reviewed criteria texts.

## Product Principles

1. **Explain before judging.** Every result shows what was measured, the reference band, and what to do. If something cannot be explained on screen, it does not ship.
2. **Formative, not evaluative.** The app supports training and does not replace the preceptor. Deviation is a direction to adjust, not a failure.
3. **Privacy is visible.** Wherever a video is chosen or analyzed, the screen says it stays on the phone.
4. **Honest about the reference.** Show when the reference is preliminary, unavailable or from another method version. Never compare across `pipeline_version`.
5. **Designed for the bench.** Large targets, glanceable numbers, one main action per screen, readable at arm's length with gloves on.

## Accessibility & Inclusion

- WCAG 2.2 AA: text contrast ≥ 4.5:1, non-text indicators ≥ 3:1, visible keyboard focus, `prefers-reduced-motion` respected.
- Status always icon + text, never color alone (US-E1).
- Touch targets ≥ 48 px (current `min-h-12`). Body text ≥ 16 px, nothing below 14 px.
- Left-handed users: dominant/non-dominant everywhere after onboarding.
- Bias to test: hand detection across skin tones and with gloves; retake tips must never blame the student's body.
