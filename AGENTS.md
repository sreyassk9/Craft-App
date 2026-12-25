# AGENTS.md

## Project Context

This is a standalone full-stack app: a React/Vite frontend and an
Express + PostgreSQL (Prisma) backend under `backend/`. It has no
dependency on any external hosted service — everything runs locally.

Start with `README.md` for local setup and `backend/README.md` for the API
reference.

## Key Files

- `src/api/apiClient.js` — the frontend's HTTP client for the backend API.
- `src/lib/AuthContext.jsx` — auth state (login/register/logout), backed by
  JWTs issued by the backend.
- `backend/src/routes/` — REST endpoints.
- `backend/prisma/schema.prisma` — database schema.
- `vite.config.js` — Vite config.
- `.env.local` / `backend/.env` — local-only environment values; never
  commit secrets.

## Working Notes

- Run `npm run dev:all` from the repo root to start both frontend and
  backend together (after each has had `npm install` run once).
- The frontend talks to the backend via `VITE_API_URL` (see `.env.example`).
- Run `npm run lint` and `npm run build` before finishing frontend changes.
