# Quiral

Phone-first web app (PWA) where medical students record themselves practicing basic
surgical techniques on a simulator and get an automatic, explainable, formative assessment
of hand technique, computed on the device with MediaPipe Hand Landmarker. The student's
video never leaves the phone.

Project context, architecture and rules: `CLAUDE.md`, `REQUIREMENTS.md`, `AGENTS.md`.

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

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL (`https://<project-ref>.supabase.co`, or `http://127.0.0.1:54321` for the local stack). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable key (`sb_publishable_...`). Safe in the browser; access is enforced by RLS. |
| `ALLOWED_DEV_ORIGINS` | no | Dev only. Comma-separated LAN hosts allowed to load the dev server, e.g. `192.168.0.107`, for testing on a phone. |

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
