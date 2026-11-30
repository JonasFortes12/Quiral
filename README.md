<p align="center">
  <img src="docs/images/cover.png" alt="Quiral" width="720">
</p>

# Quiral

**Automatic, explainable feedback on basic surgical technique, from a phone video.**

Quiral is a phone-first web app (PWA) for medical students at the Federal University of
Ceará (UFC). A student films their hands practicing on a simulator (a synthetic skin pad),
and the app compares their technique with a reference recorded by UFC preceptors,
criterion by criterion. The first practice is suturing (simple interrupted stitch with
instrument tie). Incision comes next.

## How it works

1. **Before practicing**, the criteria screen shows what will be evaluated, why, and how
   to film (rear camera, top-down, about 30 cm above the hands).
2. **The student records** the gesture on their phone.
3. **The phone analyzes the video.** MediaPipe Hand Landmarker runs in a Web Worker and
   tracks 21 points per hand. From them come interpretable metrics: hand orientation
   (palm down to palm up) and thumb–index distance, for the dominant and non-dominant hand.
4. **A quality check** asks for a new recording when the hands were not visible enough
   (framing, lighting, occlusion), instead of producing an unreliable result.
5. **The result** shows, for each criterion, the measured value, the preceptor's
   reference band (P10–P90), whether the value is within, below or above it, and a tip to
   correct it. Each result says whose reference it is and how many repetitions it has.

Preceptors use the same app and the same pipeline to create practices and record the
reference repetitions, so students and preceptors are always measured the same way.

## Principles

- **Explainable:** every number traces back to a criterion and a reference. No single
  black-box score.
- **Formative:** for training, not grading. It does not replace the preceptor.
- **Private by design (LGPD):** the student's video is processed on the phone and never
  uploaded. Only summary metrics and quality data are saved.
- **Honest:** no claim of pedagogical effectiveness before validation against preceptor
  ratings (OSATS).

The approach follows Gomez et al., _Explainable AI for Automated User-specific Feedback in
Surgical Skill Acquisition_ (Johns Hopkins, arXiv 2508.02593, 2025), adapted to phone
video, Portuguese and local validation with preceptors.

## Status

Phase 1 (proof of concept): one gesture per recording, two metrics, preceptor-owned
practices with their references, results and practice history. Next phases add more
suturing criteria, analysis of a photo of the finished stitches, and incision.

## Stack

Next.js 16 (App Router) + TypeScript + React 19, Tailwind CSS 4, MediaPipe Tasks Vision
(on-device, in a Web Worker), Supabase (Auth, Postgres with RLS), hosted on Vercel.

Architecture, rules and requirements: [`CLAUDE.md`](CLAUDE.md),
[`REQUIREMENTS.md`](REQUIREMENTS.md), [`PRODUCT.md`](PRODUCT.md), [`AGENTS.md`](AGENTS.md).

## Requirements

- Node 24 (`.nvmrc`)

## Commands

```bash
npm install            # also copies the MediaPipe WASM to public/mediapipe/wasm (postinstall)
npm run dev            # dev test page: /dev/mediapipe
npm test               # Vitest (pure CV functions)
npm run typecheck      # next typegen && tsc --noEmit
npm run lint
npm run build
```

## Environment variables

| Variable                               | Required | Purpose                                                                                                           |
| -------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | yes      | Supabase project URL (`https://<project-ref>.supabase.co`, or `http://127.0.0.1:54321` for the local stack).      |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes      | Supabase publishable key (`sb_publishable_...`). Safe in the browser; access is enforced by RLS.                  |
| `ALLOWED_DEV_ORIGINS`                  | no       | Dev only. Comma-separated LAN hosts allowed to load the dev server, e.g. `192.168.0.107`, for testing on a phone. |

Put them in `.env.local` (never committed). Never put the Supabase **secret** key in a
`NEXT_PUBLIC_` variable: it bypasses RLS.

## Supabase

Cloud project in São Paulo (`sa-east-1`). Schema changes only as SQL migrations in
`supabase/migrations/`, each table with its RLS policies in the same migration.

```bash
npx supabase start                      # local stack (Docker): API :54321, Studio :54323
npx supabase status                     # local URL and keys
npx supabase stop
npx supabase migration new <name>       # new file in supabase/migrations/
npx supabase db reset                   # local: re-apply all migrations + seed.sql
npx supabase test db                    # pgTAP tests in supabase/tests/ (RLS, auth hook)
npx supabase gen types --lang typescript > lib/supabase/database.types.ts   # after schema changes

npx supabase login                      # once per machine
npx supabase link --project-ref <ref>   # once per clone (asks for the DB password)
npx supabase db push --remote           # apply pending migrations to the linked cloud project
                                        # (without --remote, CLI 3.x targets the LOCAL db)
```

To point the app at the local stack, use its URL and publishable key (from
`npx supabase status`) in `.env.local`.

### Auth

Sign-in is **email + password** (`signUp` / `signInWithPassword`), without email
confirmation: no auth email is sent, so no SMTP is needed. Only domains listed in
`public.allowed_email_domains` can sign up; the **Before User Created** hook
(`public.hook_before_user_created`) enforces it server-side. New users get a `student`
profile; roles are assigned via SQL by an admin.

Cloud project setup (once, in the dashboard):

1. Authentication → Hooks → **Before User Created** → Postgres function
   `public.hook_before_user_created`.
2. Authentication → Sign In / Providers → Email: **Confirm email off**.
3. Password reset: no reset email without SMTP; an admin resets passwords in
   Authentication → Users.

## Deploy (Vercel)

1. Import the Git repository in Vercel. Framework preset: Next.js; build and install
   commands stay default (`npm install` runs the postinstall that copies the MediaPipe WASM).
2. Settings → Environment Variables: `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` of the cloud project, for Production and Preview.
   They are inlined at build time: redeploy after changing them.
3. `vercel.json` pins functions to `gru1` (São Paulo), next to the Supabase project.
   Node version comes from `engines.node` (`24.x`).
4. Apply migrations to the cloud project first (`npx supabase db push --remote`) and do
   the Auth setup above.

HTTPS is required for the camera (`getUserMedia`); Vercel domains already provide it.
`/dev/mediapipe` stays reachable without sign-in (it only processes a local file).
