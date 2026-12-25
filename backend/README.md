# Saintgits SMS — Standalone Backend

Express + PostgreSQL + Prisma backend for the Saintgits Institute of Management Student Management System.

## Quick Start

Start Postgres (from the repo root, requires Docker):

```bash
docker compose up -d
```

Then set up the backend:

```bash
cd backend
cp .env.example .env          # defaults already match docker-compose.yml
npm install
npm run db:generate
npm run db:push               # creates tables in PostgreSQL
npm run db:seed               # inserts sample data + admin/student users
npm run dev
```

Server runs on `http://localhost:4000`.

## Test Accounts (after seeding)

| Role    | Email                        | Password     |
|---------|------------------------------|--------------|
| Admin   | admin@saintgits.org          | admin123     |
| Student | arjun.menon@saintgits.org   | student123   |

## API Endpoints

### Auth
| Method | Path                      | Auth | Description                  |
|--------|---------------------------|------|-------------------------------|
| POST   | /api/auth/register        | No   | Register a new user           |
| POST   | /api/auth/login           | No   | Login, returns JWT            |
| GET    | /api/auth/me               | Yes  | Get current user              |
| POST   | /api/auth/forgot-password  | No   | Request a password reset link |
| POST   | /api/auth/reset-password   | No   | Reset password using a token  |

> No email service is configured for local dev. `forgot-password` logs the
> reset link to the backend console instead of sending an email — copy it
> from the terminal running `npm run dev` in `backend/`.

### Students (admin only for write)
| Method | Path                  | Auth  | Description            |
|--------|-----------------------|-------|------------------------|
| GET    | /api/students         | Admin | List (with filters)    |
| GET    | /api/students/me      | Yes   | Get own linked profile |
| GET    | /api/students/:id     | Yes   | Get by ID              |
| POST   | /api/students         | Admin | Create                 |
| PUT    | /api/students/:id     | Admin | Update                 |
| DELETE | /api/students/:id     | Admin | Delete                 |
| POST   | /api/students/bulk    | Admin | Bulk create            |

### Notifications
| Method | Path                    | Auth | Description           |
|--------|-------------------------|------|-----------------------|
| GET    | /api/notifications      | Yes  | List all              |
| POST   | /api/notifications      | Admin| Create                |
| PUT    | /api/notifications/:id/read | Yes | Mark as read      |

### AI Assistant
| Method | Path                    | Auth | Description           |
|--------|-------------------------|------|-----------------------|
| GET    | /api/notifications      | Yes  | List all              |
| POST   | /api/notifications      | Admin| Create                |
| PUT    | /api/notifications/:id/read | Yes | Mark as read      |

### AI Assistant
| Method | Path           | Auth | Description           |
|--------|----------------|------|-----------------------|
| POST   | /api/ai/chat   | Yes  | Ask a question        |

## Auth

All protected routes require a `Authorization: Bearer <token>` header. JWT is returned on login/register.

## Database Schema

See `prisma/schema.prisma` for the full schema.