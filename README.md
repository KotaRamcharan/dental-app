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
