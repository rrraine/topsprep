# Pebble — TOPCIT Reviewer

AI-adaptive web app helping Filipino BSIT/BSCS students review for the TOPCIT certification exam.
Capstone project, team `2526-sem2-cs342-03`, Cebu Institute of Technology – University.

Two client surfaces — a Student PWA and an Admin panel — share one NestJS backend and one
PostgreSQL database. A knowledge-tracing engine estimates per-domain mastery from practice
responses and drives an AI-guided study roadmap, adaptive item routing, and self-referential
progress visualizations (never peer/leaderboard comparisons).

For the full proposal and requirements, see [`docs/PREPCIT.md`](docs/PREPCIT.md) (Software
Proposal) and [`docs/PREPCIT-SRS.md`](docs/PREPCIT-SRS.md) (SRS). For a condensed feature-by-feature
reference, see [`docs/FEATURES.md`](docs/FEATURES.md).

## Monorepo layout

Turborepo + pnpm workspaces.

```
apps/
  student/    Student PWA (Next.js) — diagnostic assessment, roadmap, practice modes, mock exam
  admin/      Admin panel (Next.js) — content bank, review queue, user management, analytics
  api/        NestJS backend — modular monolith, shared by both clients
packages/
  db/         Prisma schema, migrations, generated client (@topsprep/db)
  types/      Shared TS types/interfaces/constants (@topsprep/types)
  ui/         Shared React components (@topsprep/ui)
  mocks/      Shared mock data for local/dev use
docs/         Architecture, conventions, API contract, deployment, feature reference, proposal/SRS
infra/        Local dev infrastructure (docker-compose: Postgres, Redis, Judge0)
```

### Backend module map (`apps/api/src/`)

| Module           | Owns                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `auth/`          | `users` table; login, JWT issue/verify, role checks, rate limiting (public routes + internal verification service) |
| `content-bank/`  | `items` table (JSONB across MCQ/short-answer/description/case-analysis/coding/diagram types)                       |
| `progress-sync/` | Response history, mastery estimates, BKT recompute, offline reconciliation, real-time adaptive item routing        |
| `roadmap/`       | Study roadmap generation/re-ranking (calls `ai-gateway/`)                                                          |
| `execution/`     | Judge0 client only — self-hosted code execution sandbox, no DB/AI access                                           |
| `review-queue/`  | Admin approval workflow for AI-drafted/edited items before they go live                                            |
| `ai-gateway/`    | Sole choke point for the external AI API (explanations, item drafts, mock exam reports, roadmap generation)        |
| `mock-exam/`     | Weekly official-structure mock exam: assembly, autosave, grading, performance report                               |
| `notifications/` | In-app notifications (header bell) for students and admins                                                         |
| `mail/`          | Sole choke point for the external email API (password-reset links)                                                 |

`auth/` is the only module with public, unauthenticated routes (`/auth/*`); everything else is
reached module-to-module. Full detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Stack

- **Frontend**: Next.js (React 19) — Student PWA on port 3000, Admin panel on port 3001
- **Backend**: NestJS modular monolith on port 3333
- **ORM**: Prisma 7.10.0, via `@prisma/adapter-pg` driver adapters — schema in
  [`packages/db/schema.prisma`](packages/db/schema.prisma), client generated into
  `packages/db/generated/`, consumed as `@topsprep/db`
- **Database**: PostgreSQL
- **Cache/sessions**: Redis (JWT revocation, rate limiting, ephemeral session state only)
- **Auth**: Passport (local email/password + bcrypt, optional Google OAuth 2.0); backend is the
  sole JWT issuer; stateless (session state in JWT + Redis, never server memory)
- **Code execution**: self-hosted Judge0, reached only through `execution/`
- **AI**: Gemini API (`generateContent`), reached only through `ai-gateway/`
- **Email**: Resend, reached only through `mail/`
- **Diagramming**: draw.io/diagrams.net, embedded client-side
- **Pre-commit**: Husky — lint/format, no `console.log`, commit message format, type-check on
  staged packages

## Live deployment

- Student app: https://pebble.lorraine.dev
- Admin app: https://admin.pebble.lorraine.dev
- API: https://api.pebble.lorraine.dev

These URLs are the production hosts documented in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Confirm they are
the ones you are submitting before relying on this section.

## Getting started

### Prerequisites

- Node.js ≥ 20
- pnpm (`packageManager` pinned in [`package.json`](package.json))
- Docker, for local Postgres/Redis/Judge0

### Setup

```bash
# Install dependencies
pnpm install

# Copy env files and fill in real values
cp .env.example .env
cp apps/student/.env.example apps/student/.env.local
cp apps/admin/.env.example apps/admin/.env.local

# Start local infra (Postgres, Redis, Judge0)
docker compose -f infra/docker-compose.yml up -d

# Apply migrations and generate the Prisma client
pnpm --filter @topsprep/db migrate:deploy
pnpm --filter @topsprep/db generate

# Run everything
pnpm dev
```

See [`docs/instructions/DOCKER-POSTGRES-SETUP.md`](docs/instructions/DOCKER-POSTGRES-SETUP.md) for
the Postgres setup walkthrough and [`docs/instructions/CODE-EXECUTION-JUDGE0.md`](docs/instructions/CODE-EXECUTION-JUDGE0.md)
for a Judge0 caveat on Windows/macOS (it won't execute code on Docker Desktop/WSL2 — point
`JUDGE0_BASE_URL` at a hosted instance for local dev there instead).

### Environment variables

Names only; never commit real values. Copy the `.env.example` files listed above and fill them in.

| File                      | Variables                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env` (API)              | `NODE_ENV`, `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `COOKIE_SECURE`, `COOKIE_DOMAIN`, `CORS_ALLOWED_ORIGINS`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_CALLBACK_URL`, `FRONTEND_URL`, `ADMIN_FRONTEND_URL`, `AI_API_KEY`, `AI_MODEL`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`, `EMAIL_VERIFICATION_TOKEN_TTL_MINUTES`, `PORT`, `NEXT_PUBLIC_API_URL` |
| `apps/student/.env.local` | `NEXT_PUBLIC_API_URL`, `ADMIN_APP_URL`, `NEXT_PUBLIC_ADMIN_APP_URL`                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `apps/admin/.env.local`   | see `apps/admin/.env.example`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Commands

```bash
# Dev (all apps via Turborepo)
pnpm dev

# Dev, single app
pnpm --filter student dev
pnpm --filter admin dev
pnpm --filter api dev

# ⚠️ `pnpm --filter api dev` bypasses Turborepo and skips the @topsprep/types watcher.
# For live-editing of @topsprep/types during development, use instead:
turbo run dev --filter=api

# Prisma (packages/db)
pnpm --filter @topsprep/db migrate:dev      # create + apply a migration locally
pnpm --filter @topsprep/db migrate:deploy   # apply pending migrations (CI/dev/prod)
pnpm --filter @topsprep/db generate         # regenerate Prisma Client after schema changes
pnpm --filter @topsprep/db studio           # inspect data

# Lint / type-check / test / build
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Non-negotiable design rules

1. **No gamification** — no leaderboards, rankings, or peer/cohort comparison, ever. Progress
   views compare a student only to their own history.
2. **No real TOPCIT exam items anywhere** — every item is authored against the official syllabus,
   never sourced from real exam questions.
3. **AI-drafted items always route through `review-queue/`** before publishing — no auto-publish
   path.
4. **No in-app reproduction of TOPCIT syllabus excerpts** — link out to the official source.
5. **Mock Exam gives zero feedback during the attempt.**
6. **Judge0 only through `execution/`, the AI API only through `ai-gateway/`** — never called
   directly from another module.
7. **`/auth/*` is public by design** — rate limiting, refresh-token rotation, and
   `httpOnly`/`Secure`/`SameSite=Strict` cookies are required there, not optional hardening.

## Further documentation

| Doc                                                                                | Covers                                                                   |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)                                     | Full system diagram, module responsibilities, data flows                 |
| [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md)                                       | Backend/frontend conventions, PR checklist, Husky hook detail            |
| [`docs/DATA-MODEL.md`](docs/DATA-MODEL.md)                                         | Database schema reference                                                |
| [`docs/SCHEMA-CHANGES.md`](docs/SCHEMA-CHANGES.md)                                 | Schema change log                                                        |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)                                         | Environments, scale targets, hosting choices, per-env config             |
| [`docs/FEATURES.md`](docs/FEATURES.md)                                             | Condensed MVP feature reference                                          |
| [`docs/API-ENDPOINTS.md`](docs/API-ENDPOINTS.md)                                   | Student/Admin endpoint contract against the schema                       |
| [`docs/TO-RESOLVE.md`](docs/TO-RESOLVE.md)                                         | Open questions blocking further decisions                                |
| [`docs/instructions/`](docs/instructions)                                          | Setup walkthroughs: Docker Postgres, Judge0, DB connections, JWT testing |
| [`docs/PREPCIT.md`](docs/PREPCIT.md), [`docs/PREPCIT-SRS.md`](docs/PREPCIT-SRS.md) | Source-of-truth Software Proposal and SRS                                |

This file (`.claude/CLAUDE.md`) and the `topsprep-context` skill carry the same project context
for AI coding assistants — keep them in sync with this README when any of it changes.
