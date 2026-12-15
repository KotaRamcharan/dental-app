# DentaCare — Dental Clinic Platform

Monorepo for the DentaCare patient mobile app and clinic staff dashboard/API. See [PLAN.md](PLAN.md) for the v1 spec, data model, and architecture notes.

## Workspaces

- `apps/web` — Next.js 16 staff dashboard, public clinic site, backend REST API (`/api/*`), and Clerk webhooks.
- `apps/mobile` — Expo 57 React Native patient app (and staff inbox/calls).

## Common Commands

Run from the repository root (uses `npm` workspaces):

```bash
# Start Next.js web app & API (http://localhost:3000)
npm run web

# Start Expo Metro bundler for mobile
npm run mobile

# Run web unit tests (Vitest)
npm test

# Typecheck all workspaces
npm run typecheck

# Database migrations & seed (apps/web)
npm run db:generate
npm run db:migrate
npm run db:seed
```

## Setup

```bash
npm install
cp apps/web/.env.example apps/web/.env       # then fill it in — every key is documented
cp apps/mobile/.env.example apps/mobile/.env
npm run db:migrate && npm run db:seed
```

`npm run typecheck` works on a fresh clone (the web script runs `next typegen` first).
CI (`.github/workflows/ci.yml`) runs typecheck, lint, tests and a production build for
the web app, and a typecheck for mobile.

## Reminders

`vercel.json` schedules `/api/cron/reminders` every 15 minutes. Set `CRON_SECRET` in the
deployment — without it the route refuses every request. Vercel Cron at that frequency
needs a paid plan. Devices register through `POST /api/push-token`; the mobile app does
not call it yet (see PLAN.md Phase 11).

## Hero videos

The landing page and the mobile sign-in screen open on short looping videos that are
**rendered from the app's own screenshots**, so they can be regenerated when the UI changes:

```bash
python3 apps/web/scripts/render-hero-video.py          # → apps/web/public/video/
python3 apps/mobile/scripts/render-auth-hero-video.py  # → apps/mobile/assets/video/
```

Both need Python 3, Pillow (and numpy for mobile) and `ffmpeg`. Commit the output.
`expo-video` is a native module: the first build after pulling it needs a new development
build (`npm run build:ios` / `build:android`).
