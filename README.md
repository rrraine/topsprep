# Pebble — TOPCIT Reviewer

AI-adaptive web app that helps Filipino BSIT/BSCS students review for the TOPCIT certification
exam. Capstone project, team `2526-sem2-cs342-03`, Cebu Institute of Technology – University.

Two client apps — a **Student PWA** and an **Admin panel** — share one NestJS backend and one
PostgreSQL database. A knowledge-tracing engine estimates each student's mastery per domain from
their practice answers. That estimate drives an AI-guided study roadmap, adaptive item routing, and
progress views that compare a student only to their own history (never to other students).
The app is **online-only**; it can still be installed as a PWA.

For the full proposal and requirements, see [`docs/PREPCIT.md`](docs/PREPCIT.md) (Software
Proposal) and [`docs/PREPCIT-SRS.md`](docs/PREPCIT-SRS.md) (SRS). For a short feature-by-feature
reference, see [`docs/FEATURES.md`](docs/FEATURES.md). A PDF copy of this README is at
[`docs/README.pdf`](docs/README.pdf).

## Live deployment

| App         | Production                        | Development (`development` branch)    |
| ----------- | --------------------------------- | ------------------------------------- |
| Student app | https://pebble.lorraine.dev       | https://dev.pebble.lorraine.dev       |
| Admin panel | https://admin.pebble.lorraine.dev | https://admin.dev.pebble.lorraine.dev |
| API         | https://api.pebble.lorraine.dev   | https://api.dev.pebble.lorraine.dev   |

See [Deployment](#deployment) below for how these are hosted and updated.

## Features at a glance

- **Diagnostic Assessment** — first-time placement test that seeds each student's mastery estimates.
- **Study Roadmap** — AI-generated, re-ranked as mastery changes.
- **Practice modes** — Study Area (practice on one topic from the roadmap) and Zen Mode (endless,
  adaptively mixed practice across the syllabus), with AI explanations after each answer. Item types: multiple choice, short answer, descriptive, and
  critical thinking.
- **Mock Exam** — follows the official TOPCIT structure (75 items, 1,000 points), unlimited attempts,
  autosave, no feedback until submission, then a performance report with a `readinessEstimate`.
- **Progress views** — Knowledge Map and Study Profile Radar (self-comparison only).
- **Admin panel** — content bank, review queue for AI-drafted items, user management, analytics.
- **Notifications** — in-app bell for students and admins.

## Monorepo layout

Turborepo + pnpm workspaces.

```
apps/
  student/    Student PWA (Next.js) — diagnostic, roadmap, practice modes, mock exam
  admin/      Admin panel (Next.js) — content bank, review queue, user management, analytics
  api/        NestJS backend — modular monolith, shared by both clients
packages/
  db/         Prisma schema, migrations, generated client, seed/import scripts (@topsprep/db)
  types/      Shared TS types/interfaces/constants (@topsprep/types)
  ui/         Shared React components (@topsprep/ui)
  mocks/      Shared mock data for local/dev use
docs/         Architecture, conventions, API contract, deployment, feature reference, proposal/SRS
infra/        Docker Compose files (local + production), Caddyfile, VM setup/deploy scripts
scripts/      Repo tooling (changelog check, release)
```

### Backend modules (`apps/api/src/`)

| Module           | Owns                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `auth/`          | `users` table; login, JWT issue/verify, role checks, rate limiting (public routes + internal verification) |
| `student/`       | Student-facing routes                                                                                      |
| `admin/`         | Admin-facing routes                                                                                        |
| `content-bank/`  | Practice items (MCQ, short answer, descriptive, critical thinking; coding/diagram schema kept for later)   |
| `progress-sync/` | Response history, mastery estimates, BKT recompute, real-time adaptive item routing                        |
| `roadmap/`       | Study roadmap generation and re-ranking (calls `ai-gateway/`)                                              |
| `mock-exam/`     | Mock exam assembly, autosave, grading, and reports                                                         |
| `review-queue/`  | Admin approval of AI-drafted/edited items before they go live                                              |
| `ai-gateway/`    | The only module that calls the external AI API (explanations, item drafts, mock exam reports, roadmaps)    |
| `execution/`     | Judge0 client only (self-hosted code execution); kept for future coding items                              |
| `notifications/` | In-app notifications for students and admins                                                               |
| `mail/`          | The only module that calls the email API (password reset and email verification links)                     |

`auth/`, `student/` and `admin/` expose routes; the rest are called module-to-module. Only
`/auth/*` is reachable without logging in. Full detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Tech stack

- **Frontend**: Next.js (React 19) — Student app on port 3000, Admin panel on port 3001
- **Backend**: NestJS modular monolith on port 3333 (routes under `/api/v1`)
- **ORM**: Prisma 7.10.0 with the `@prisma/adapter-pg` driver adapter; schema in
  [`packages/db/schema.prisma`](packages/db/schema.prisma)
- **Database**: PostgreSQL (Neon in the cloud, Docker locally)
- **Cache/sessions**: Redis (JWT revocation, rate limiting, short-lived session state)
- **Auth**: Passport — email/password with bcrypt, optional Google sign-in; the backend is the only
  JWT issuer; refresh tokens in `httpOnly`/`Secure`/`SameSite=Strict` cookies
- **AI**: Groq (first choice) with Google Gemini as backup, only through `ai-gateway/`
- **Email**: Resend, only through `mail/`
- **Code execution**: self-hosted Judge0, only through `execution/`
- **Diagramming**: draw.io/diagrams.net, embedded in the browser
- **Quality gates**: ESLint, Prettier, TypeScript, Husky pre-commit hooks, commitlint, GitHub Actions CI

## Setup (local development)

### Prerequisites

- **Node.js 20 or newer**
- **pnpm** — the exact version is pinned in [`package.json`](package.json) (`packageManager`).
  Easiest way: `corepack enable`
- **Docker** (Docker Desktop on Windows/macOS) for local PostgreSQL and Redis
- **Git**

### Steps

```bash
# 1. Clone and install dependencies
git clone <repository-url> topsprep
cd topsprep
pnpm install

# 2. Create your env files from the templates
cp .env.example .env
cp apps/student/.env.example apps/student/.env.local
cp apps/admin/.env.example apps/admin/.env.local

# 3. Start local PostgreSQL, Redis and Judge0
docker compose -f infra/docker-compose.yml up -d

# 4. Create the database tables and generate the Prisma client
pnpm --filter @topsprep/db migrate:deploy
pnpm --filter @topsprep/db generate

# 5. (Optional, fresh local database only) load the TOPCIT syllabus taxonomy
pnpm --filter @topsprep/db seed

# 6. Run all three apps
pnpm dev
```

Then open:

- Student app — http://localhost:3000
- Admin panel — http://localhost:3001
- API — http://localhost:3333

The template values in `.env.example` already match the local Docker setup, so the app starts
without editing them. To use the AI features, fill in `GROQ_API_KEY` and/or `AI_API_KEY` (Gemini).
To send real emails, fill in `RESEND_API_KEY`. Google sign-in needs the `GOOGLE_OAUTH_*` values.

> **Never** run `migrate:dev` against a shared cloud database — use it only against your local
> Docker database. Shared databases only get `migrate:deploy`.

### Environment variables

Every variable is documented with a one-line comment in its template. Never commit real values.

| File                      | Main variables                                                                                                                                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env` (API + database)   | `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECURE`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `ADMIN_FRONTEND_URL`, `GROQ_API_KEY`, `AI_API_KEY`, `AI_MODEL`, `RESEND_API_KEY`, `GOOGLE_OAUTH_*`, `JUDGE0_BASE_URL`, `PORT` |
| `apps/student/.env.local` | `NEXT_PUBLIC_API_URL`, `ADMIN_APP_URL`, `NEXT_PUBLIC_ADMIN_APP_URL`                                                                                                                                                                                                          |
| `apps/admin/.env.local`   | `NEXT_PUBLIC_API_URL`, `STUDENT_APP_URL`, `NEXT_PUBLIC_STUDENT_APP_URL`                                                                                                                                                                                                      |

### Troubleshooting

- **Judge0 on Windows/macOS**: Judge0 can't run code under Docker Desktop/WSL2 (it needs cgroup v1).
  Point `JUDGE0_BASE_URL` at a hosted instance instead. Details:
  [`docs/instructions/CODE-EXECUTION-JUDGE0.md`](docs/instructions/CODE-EXECUTION-JUDGE0.md).
- **Database setup walkthrough**: [`docs/instructions/DOCKER-POSTGRES-SETUP.md`](docs/instructions/DOCKER-POSTGRES-SETUP.md)
  and [`docs/instructions/DATABASE-CONNECTIONS.md`](docs/instructions/DATABASE-CONNECTIONS.md).
- **Port already in use**: stop whatever is using 3000, 3001, 3333, 5432 or 6379, or change the
  port in the matching env file.

## Commands

```bash
# Dev (all apps via Turborepo)
pnpm dev

# Dev, single app
pnpm --filter student dev
pnpm --filter admin dev
turbo run dev --filter=api      # API + live rebuild of @topsprep/types
                                # (`pnpm --filter api dev` skips the types watcher)

# Database (packages/db)
pnpm --filter @topsprep/db migrate:dev      # create + apply a migration (local DB only)
pnpm --filter @topsprep/db migrate:deploy   # apply pending migrations
pnpm --filter @topsprep/db migrate:status   # show which migrations are applied
pnpm --filter @topsprep/db generate         # regenerate the Prisma client after schema changes
pnpm --filter @topsprep/db studio           # browse data in Prisma Studio

# Quality checks and build
pnpm lint
pnpm typecheck
pnpm test
pnpm build

# Changelog and releases (docs/RELEASING.md)
pnpm changelog:check
pnpm release <patch|minor|major|X.Y.Z> [--dry-run]
```

## Deployment

Two environments: **`dev`** (from the `development` branch) and **`prod`** (from `main`). There is
no staging tier. Full detail: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

### Where things run

| Part                      | Hosted on                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| Student app + Admin panel | **Vercel** — four projects (student/admin × prod/dev)                                       |
| API + Redis + Judge0      | **AWS EC2** — one Ubuntu VM in Singapore (2 vCPU, 2 GB RAM + swap), run with Docker Compose |
| HTTPS                     | **Caddy** on the same VM — automatic Let's Encrypt certificates                             |
| PostgreSQL                | **Neon** — separate databases for prod and dev                                              |
| AI                        | **Groq** (primary) and **Google Gemini** (backup)                                           |
| Email                     | **Resend**                                                                                  |

The API runs on an always-on VM (not a service that sleeps) so a Mock Exam is never interrupted
by a cold start.

### How a deploy happens

Deploys are automatic. After CI passes on a push to `main` (→ prod) or `development` (→ dev),
the GitHub Actions workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. **API** — briefly opens SSH to the VM for the GitHub runner only, pulls the latest code, and
   runs `infra/scripts/deploy.sh`. That script rebuilds the Docker images, **applies database
   migrations**, restarts the services, and waits up to 150 s for the `/health` check to pass.
   SSH is closed again afterwards, even if the deploy failed.
2. **Web apps** — builds the Student and Admin apps and deploys them to Vercel with the Vercel CLI.

Manual deploy on the VM (same steps the workflow runs):

```bash
cd ~/topsprep && git pull --ff-only && bash infra/scripts/deploy.sh          # prod
cd ~/topsprep-dev && git pull --ff-only && bash infra/scripts/deploy.sh dev  # dev
```

### Setting up a new server

1. Create an **x86_64** Ubuntu 22.04 VM (Judge0 does not run on ARM).
2. Run `infra/scripts/setup-vm.sh` — installs Docker, sets up the firewall and swap, and switches
   the kernel to cgroup v1 for Judge0.
3. Create `infra/.env.prod` from `infra/.env.prod.example` (and `infra/.env.dev` for dev) with real
   secrets. These files are never committed.
4. Point the DNS records for the API domains at the VM.
5. Run `bash infra/scripts/deploy.sh` (prod) or `bash infra/scripts/deploy.sh dev`.

Production secrets are never shared with dev, and the API refuses to start in production if
cookies aren't `Secure` or if the two JWT secrets are the same.

## Design rules

1. **No gamification** — no leaderboards, rankings, or comparing students to each other. The one
   exception is the Dashboard Benchmark tab, which shows only anonymous group statistics.
2. **No real TOPCIT exam items** — all practice items are written from the official syllabus. The
   only exception is the separately marked Official TOPCIT Mock Simulation Exam.
3. **AI-drafted items always go through admin review** (`review-queue/`) before students see them.
4. **No copying of TOPCIT syllabus text into the app** — link to the official source instead.
5. **Mock Exam shows no feedback during the attempt** — answers and explanations appear only after
   submission.
6. **External services only through their gateway module** — AI through `ai-gateway/`, Judge0
   through `execution/`, email through `mail/`.
7. **`/auth/*` is public by design**, so rate limiting, refresh-token rotation, secure cookies and
   a strict CORS list are required there.

## Further documentation

| Doc                                                                                                                                                          | Covers                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)                                                                                                               | System diagram, module responsibilities, data flows                                                             |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)                                                                                                                   | Environments, hosting, CI/CD pipeline, per-environment config                                                   |
| [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md)                                                                                                                 | Coding conventions, PR checklist, pre-commit hooks                                                              |
| [`docs/DATA-MODEL.md`](docs/DATA-MODEL.md)                                                                                                                   | Database schema reference                                                                                       |
| [`docs/SCHEMA-CHANGES.md`](docs/SCHEMA-CHANGES.md)                                                                                                           | Schema change log                                                                                               |
| [`docs/FEATURES.md`](docs/FEATURES.md)                                                                                                                       | Feature reference                                                                                               |
| [`docs/API-ENDPOINTS.md`](docs/API-ENDPOINTS.md)                                                                                                             | Student/Admin API endpoint contract                                                                             |
| [`docs/CODE-MAP.md`](docs/CODE-MAP.md)                                                                                                                       | Which module owns which route                                                                                   |
| [`docs/RELEASING.md`](docs/RELEASING.md), [`CHANGELOG.md`](CHANGELOG.md)                                                                                     | Versioning, release steps, release history                                                                      |
| [`CLOSED_DECISIONS.md`](CLOSED_DECISIONS.md)                                                                                                                 | Log of team design decisions                                                                                    |
| [`docs/instructions/`](docs/instructions)                                                                                                                    | Setup walkthroughs: Docker Postgres, Judge0, database connections, JWT                                          |
| [`docs/final-submission/project-documents/`](docs/final-submission/project-documents)                                                                        | SRS, SDD, SPMP, STD, RTM, and the functional, integration/system/regression and performance test results (Word) |
| [`docs/final-submission/Feature_Completion_Matrix.docx`](docs/final-submission/Feature_Completion_Matrix.docx)                                               | Status of every approved SDD feature, with evidence                                                             |
| [`docs/final-submission/Deployment_Evidence.docx`](docs/final-submission/Deployment_Evidence.docx)                                                           | Live URLs, hosting, deploy pipeline and releases                                                                |
| [`docs/final-submission/Refactoring_Evidence.docx`](docs/final-submission/Refactoring_Evidence.docx)                                                         | Code refactorings and progress on the MVP refactoring priorities                                                |
| [`docs/final-submission/MVP_Validation_Findings_and_Refactoring_Priorities.md`](docs/final-submission/MVP_Validation_Findings_and_Refactoring_Priorities.md) | MVP validation results (also as `.docx`)                                                                        |
| [`docs/PREPCIT.md`](docs/PREPCIT.md), [`docs/PREPCIT-SRS.md`](docs/PREPCIT-SRS.md)                                                                           | Software Proposal and SRS                                                                                       |
