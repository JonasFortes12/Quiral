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
| `ALLOWED_DEV_ORIGINS` | no | Dev only. Comma-separated LAN hosts allowed to load the dev server, e.g. `192.168.0.107`, for testing on a phone. |

Put them in `.env.local` (never committed).
