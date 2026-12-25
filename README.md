# Saintgits SMS — Student Management System

A full-stack student management system:

- **Frontend** — React + Vite, Tailwind CSS, shadcn/ui components
- **Backend** — Express + PostgreSQL (via Prisma), JWT auth
- **AI Assistant** — optional, uses any OpenAI-compatible API; falls back to a
  plain data summary if no API key is configured

This app runs entirely on your own machine — no external accounts or hosted
services required.

## Prerequisites

- Node.js 20+
- Docker (for the bundled PostgreSQL container) — or your own PostgreSQL instance

## Run Locally

**1. Start the database**

```bash
docker compose up -d
```

This starts PostgreSQL on `localhost:5432` with credentials matching
`backend/.env.example`. If you'd rather use your own PostgreSQL install, skip
this and point `DATABASE_URL` in `backend/.env` at it instead.

**2. Set up and start the backend**

```bash
cd backend
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

The API runs at `http://localhost:4000`.

**3. Set up and start the frontend** (in a new terminal, from the repo root)

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`, or `http://localhost:5174` if the default port is already in use).

Alternatively, once both `npm install` steps above have been run once, you
can start both servers together from the repo root:

```bash
npm run dev:all
```

## Test Accounts

Created by `npm run db:seed` in the backend:

| Role    | Email                        | Password     |
|---------|-------------------------------|--------------|
| Admin   | admin@saintgits.org           | admin123     |
| Student | arjun.menon@saintgits.org     | student123   |

## Project Structure

```
.
├── src/                # React frontend
│   ├── api/apiClient.js    # talks to the backend over HTTP
│   ├── lib/AuthContext.jsx # auth state (login/register/logout)
│   ├── pages/               # route-level pages
│   └── components/          # shared UI (shadcn/ui based)
├── backend/             # Express + Prisma API
│   ├── prisma/schema.prisma # database schema
│   └── src/routes/          # REST endpoints
└── docker-compose.yml   # local PostgreSQL for development
```

## AI Assistant (optional)

This project includes an integrated AI assistant that runs entirely locally via Ollama.
By default it uses the `qwen3:8b` model for responses and `nomic-embed-text` for embeddings.

To enable full assistant functionality, install and start Ollama on your machine, then pull the required models:

```bash
ollama pull qwen3:8b
ollama pull nomic-embed-text
```

Start the local Ollama service before using the assistant:

```bash
ollama serve
```

Then configure the backend AI settings by copying `backend/.env.example` to `backend/.env` and verifying the Ollama settings:

```env
AI_PROVIDER="ollama"
OLLAMA_MODEL="qwen3:8b"
OLLAMA_URL="http://localhost:11434"
EMBEDDING_MODEL="nomic-embed-text"
```

The AI assistant is available to authenticated users in the application under the `AI Assistant` navigation item.

If Ollama is unavailable, the assistant still loads, but real AI replies require the local Ollama service.

## Password Reset (local dev)

There's no email service wired up for local development. When a user
requests a password reset, the reset link is printed to the backend's
terminal (`npm run dev` inside `backend/`) instead of being emailed. In a
real deployment, replace the `console.log` in
`backend/src/routes/auth.js` with a real email provider.

## Available Scripts

Root (frontend):
- `npm run dev` — start the Vite dev server
- `npm run dev:all` — start frontend and backend together
- `npm run build` — production build
- `npm run lint` — lint the frontend

Backend (`cd backend`):
- `npm run dev` — start the API with auto-reload
- `npm run db:studio` — open Prisma Studio to browse the database
- `npm run db:seed` — reset sample data
