# CLAUDE.md

Project context for **TOPSPREP** (formerly NITSPrep) — AI-adaptive TOPCIT exam-prep web app.
Capstone team `2526-sem2-cs342-03`, Cebu Institute of Technology – University. This file loads
into every session — keep it lean. Deeper detail (full module responsibilities, PR checklist,
testing conventions, Husky config) lives in the `topsprep-context` skill and `docs/` — check
those when a task needs more than what's here.

## Default behavior

1. Use the `explain-simply` skill on every invocation for clear, accessible explanations throughout
   all interactions and explanations.

2. **Schema modifications require confirmation and reporting:**
   - Before modifying `packages/db/schema.prisma` or creating/applying migrations, explicitly ask
     the user to confirm the changes with a summary of what will change.
   - After any schema modification is completed, provide a detailed report including:
     - What tables/columns/relations were added, modified, or removed
     - Any migrations created and their status
     - Rebuild/regenerate commands that were run
     - Any downstream impacts on generated types (`@topsprep/db`) or dependent apps/modules
   - This ensures schema changes are deliberate and fully tracked.

## What this is

Web app (not mobile), two client surfaces (Student PWA + Admin panel) sharing one NestJS backend
and one PostgreSQL database, helping Filipino BSIT/BSCS students review for TOPCIT via AI-adaptive
practice. **Currently online-only** (PWA installability retained, no offline sync). Item types: MCQ, short answer,
descriptive, critical thinking. Full spec: `PREPCIT.md` (Software Proposal) and `PREPCIT-SRS.md` (SRS).

## Stack (confirmed — don't change without flagging it)

- **Monorepo**: Turborepo — `apps/student`, `apps/admin`, `apps/api`, `packages/ui`, `packages/types`, `packages/db`
- **Frontend**: Next.js (React), both clients, PWA via service worker
- **Backend**: NestJS, **modular monolith** — not microservices (5-person team, capstone timeline)
- **ORM**: Prisma, pinned to **7.10.0** exact (decided — not TypeORM). Schema lives in
  `packages/db/schema.prisma`; the client is generated (TS source, not `node_modules`) into
  `packages/db/generated/`, built to `packages/db/dist/`, and consumed by `apps/api` as
  `@topsprep/db`. Connections go through `@prisma/adapter-pg` (driver adapters are mandatory as
  of Prisma 7) — `PrismaService` lives in `apps/api/src/prisma/`.
- **Database**: PostgreSQL
- **Cache/sessions**: Redis (JWT revocation, rate limiting, ephemeral session state only)
- **Auth**: Passport (local email/password + bcrypt, optional Google OAuth 2.0); backend is sole
  JWT issuer; stateless backend (session state in JWT + Redis, never server memory)
- **Code execution**: self-hosted Judge0 (Docker), reached only through the Execution Service module
- **Diagramming**: draw.io/diagrams.net, embedded client-side (retained for future diagram-item features)
- **AI**: external AI API (e.g. Claude API), reached only through the AI Gateway module
- **Pre-commit**: Husky, enforced (see Commands below) — lint/format, no `console.log`, commit
  message format, type-check on staged packages

## Backend module map (`apps/api/src/`)

`auth/`, `student/`, and `admin/` are the three publicly-reachable API modules (route layer).
`auth/` is a special case: it fronts public `/auth/login`, `/auth/register`, `/auth/refresh`,
`/auth/google`, `/auth/forgot-password`, `/auth/reset-password` routes (unauthenticated by design
— a user's role isn't known yet at login), _and_
exposes an internal service that `student/`/`admin/` call to verify JWTs and enforce role guards.
Don't nest Auth's public routes under `/student` or `/admin`, and don't model Auth as internal-only
— both are wrong for the same reason (see `docs/ARCHITECTURE.md` §3). Everything else below is
internal-only, called module-to-module:

| Module           | Owns                                                                                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`          | `users` table; login, JWT issue/verify, role checks, rate limiting                                                                                                                                                          |
| `content-bank/`  | `items` table (MCQ, short answer, descriptive, critical thinking; coding/diagram schema retained for future features)                                                                                                       |
| `progress-sync/` | Response history + mastery estimates; BKT recompute (server response log is canonical, never trusts client-calculated mastery); real-time adaptive item-selection/routing (Zen Mode difficulty/topic-mix, two-tier routing) |
| `roadmap/`       | Roadmap generation/re-ranking; calls `ai-gateway/`                                                                                                                                                                          |
| `execution/`     | Judge0 client only — no DB, no AI access, context-agnostic (retained for future coding-item features)                                                                                                                       |
| `review-queue/`  | Admin approval workflow for AI-drafted/edited items before they go live in `content-bank/`                                                                                                                                  |
| `ai-gateway/`    | Single choke point for all external AI API calls — explanations, item drafts, Mock Exam reports, roadmap generation                                                                                                         |
| `mock-exam/`     | Mock Exam (unlimited attempts, one open at a time): official TOPCIT paper assembly (75 items, 1000 pts), autosave, submission grading, `MockExamReport`; uses `content-bank/`, `progress-sync/`, `ai-gateway/`              |
| `notifications/` | In-app notifications (header bell) for students and admins: `notifications` table, notification rules; `student/`/`admin/` gather signals and expose the routes                                                             |

**Decided:** the real-time adaptive item-routing logic (Zen Mode difficulty/topic-mix, two-tier
domain+item routing) lives in `progress-sync/`, not split with `student/` — implemented in
`progress-sync/item-routing.util.ts`.

## Non-negotiable design rules

1. **No gamification** — no leaderboards, rankings, peer/cohort comparison, ever. Progress views
   (Knowledge Map, Study Profile Radar) compare a student only to their own history. **One sanctioned
   exception:** the Dashboard Benchmark tab (`MockExamService.getBenchmark`) — aggregate-only
   (percentile rank, score distribution, mean score per All users/My region/My school group),
   never another student's identity or individual score; region/school groups below
   `MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE` show no numbers. See `CLOSED_DECISIONS.md` (BACKEND,
   2026-10-30, 2026-11-02, 2026-11-05) — don't flag this tab again as a rule violation.
2. **No real TOPCIT exam items anywhere.** Every item is originally authored against the official
   syllabus — never sourced/derived from real exam questions. **One sanctioned exception
   (developer-confirmed 2026-11-24):** the TOPCIT Simulation Exam question set the team holds
   (`docs/TOPCIT Simulation Pre-Assessment Exam Questions.txt`, never committed to git) may be
   reproduced, and only for the fixed-paper "Official TOPCIT Mock Simulation Exam". Nothing else
   may be sourced from real exam items, and set items must stay marked as such (not mixed into the
   original-authored bank). See `CLOSED_DECISIONS.md` (BACKEND, 2026-11-24) — don't flag that
   exam as a rule violation, but do flag any other use of real items.
3. **AI-drafted items always route through `review-queue/`** before publishing — no auto-publish
   path, ever.
4. **Reference-lesson content**: TOPCIT syllabus excerpt redistribution rights are unverified —
   link out to the official source, don't reproduce excerpts in-app.
5. **Mock Exam gives zero feedback during the attempt.** Students see no answer key, explanations,
   or correctness indicators until after final submission.
6. **Judge0 only through `execution/`, AI API only through `ai-gateway/`** — never called directly
   from another module.
7. **`/auth/*` is a public, unauthenticated-by-design surface** — rate limiting (per-IP _and_
   per-account), refresh-token rotation, `httpOnly`/`Secure`/`SameSite=Strict` cookie storage, and
   CORS lockdown are required, not optional hardening. Full detail: `docs/ARCHITECTURE.md` §9,
   `docs/CONVENTIONS.md` §4.

## Commands

```bash
# Install (from repo root)
pnpm install

# Dev (all apps via Turborepo)
pnpm dev

# Dev, single app
pnpm --filter student dev
pnpm --filter admin dev
pnpm --filter api dev

# ⚠️ Important: `pnpm --filter api dev` bypasses Turborepo and doesn't start the types watcher.
# For live-editing of @topsprep/types during development, use instead:
turbo run dev --filter=api

# Local Postgres (Docker Compose, for day-to-day dev — see docs/DEPLOYMENT.md)
docker compose -f infra/docker-compose.yml up -d

# Prisma
pnpm --filter @topsprep/db migrate:dev      # create + apply a migration locally
pnpm --filter @topsprep/db migrate:deploy   # apply pending migrations (CI/dev/prod)
pnpm --filter @topsprep/db generate         # regenerate Prisma Client after schema changes
pnpm --filter @topsprep/db studio           # inspect data

# Lint / type-check / test
pnpm lint
pnpm typecheck
pnpm test

# Build
pnpm build

# Changelog / releases (docs/RELEASING.md)
pnpm changelog:check                              # also runs in CI
pnpm release <patch|minor|major|X.Y.Z> [--title "…"] [--dry-run]
```

> Commands above are the team's intended shape based on the Turborepo/Prisma setup — verify
> against actual `package.json` scripts once the repo is scaffolded, and update this section if
> they differ.

## Conventions (full detail in `docs/CONVENTIONS.md`)

- NestJS: kebab-case files, PascalCase classes, thin controllers, `Create*Dto`/`Update*Dto` per
  resource, NestJS built-in exceptions only (`NotFoundException`, `ConflictException`,
  `BadRequestException`), never leak raw Prisma/DB errors to the client.
- Never store or return a plaintext/raw password — hash with bcrypt, exclude via a shared
  `userSafeSelect` constant on every Prisma query touching `User`.
- Schema changes only via `prisma migrate dev`/`deploy` — never hand-edited SQL.
- React: explicit return types, JSDoc on non-trivial functions/hooks, `.interface.ts` for payload
  shapes in `packages/types`, constants extracted to `constants/`, no `console.log()`.
- Commit format: `[MODULE] <type>: <Sentence case description>` — e.g.
  `[ROADMAP] feat: Re-rank topics after mock exam submission`. Enforced by commitlint/Husky.
- Branch names: `feat/<author>/<description>` or `fix/<author>/<description>`.

## Versioning & releases (full process: `docs/RELEASING.md`)

- SemVer (`MAJOR.MINOR.PATCH`), versioned **by release, not by sprint**. Pre-1.0 now; `1.0.0` is
  reserved for the Pebble rebrand. Root + `apps/*` `package.json` share one version.
- Any PR with a user-facing change adds a `- ` line under `## [Unreleased]` in `CHANGELOG.md`,
  inside one of the six allowed groups (`Everyone`, `Student`, `Admin`, `Mastery`, `Security`,
  `Under the hood`), plain-language, with `(PR #N)`. It's rendered publicly at the Student app's
  `/changelog` page, so CI (`pnpm changelog:check`) rejects any other shape.
- Never hand-edit versions, release headings or link refs. Use `pnpm release`. Never create or push
  `v*` tags by hand: the Release workflow tags `main` after merge. Tags exist only on `main`.
- Release commits: `[RELEASE] chore: Release vX.Y.Z`, PR `development` → `main`, then merge `main`
  back into `development`.
- Big or risky releases (e.g. `1.0.0`) use a short-lived freeze branch `release/<version>`, cut
  **from** `development`, fixes only, then PR → `main` (`docs/RELEASING.md` §4a). Its `-rc.N` tags
  are plain tags with no changelog entry; never run `pnpm release` with an `-rc` version.

## Terminology (use these exact terms, not synonyms)

- `masteryEstimate` — the knowledge-tracing model's per-domain probability (not "score")
- `readinessEstimate` — Mock Exam's post-attempt estimate vs. TOPCIT's 5-level scale
- `contentBank` / `practiceItem` — authored items (never "exam questions" or "past items")
- `domain` — the M1–M4 TOPCIT subject (not "area" — `Domain` is the topmost syllabus level;
  `competencyDomain`/the old Technology/Business-Strategy axis above it is removed)

## Logging developer decisions

If you (the agentic AI) ask the user to decide on something, log that decision in
`CLOSED_DECISIONS.md` under the matching section (`BACKEND`, `API-ENDPOINTS`, or `DATABASE`) once
they decide.

## When something looks off

Flag it, don't silently comply, if a request would: reintroduce gamification/leaderboards, imply
access to real TOPCIT items (beyond the one sanctioned simulation-exam set in rule 2), add a Faculty account role, split the backend into microservices, or
publish AI-drafted content without going through `review-queue/`. These are deliberate, already-
decided constraints, not open questions.

## Related files

- `docs/CODE-MAP.md` — **check this first** for what's actually real vs. mocked and which module
  owns which route — verified against the code, not aspirational. `TO-RESOLVE.md`/
  `API-ENDPOINTS.md` drift out of date; update `CODE-MAP.md` whenever you wire something real.
- `CLOSED_DECISIONS.md` — log of developer decisions made when asked to choose, by section
  (`BACKEND`, `API-ENDPOINTS`, `DATABASE`)
- `PREPCIT.md`, `PREPCIT-SRS.md` — source-of-truth proposal and SRS
- `docs/ARCHITECTURE.md` — full system diagram, module responsibilities, data flows
- `docs/CONVENTIONS.md` — full backend/frontend conventions, PR checklist, Husky hook detail
- `docs/DEPLOYMENT.md` — environments (`dev`/`prod`), scale targets, hosting choices, per-env config
- `docs/FEATURES.md` — condensed MVP feature reference
- `CHANGELOG.md`, `docs/RELEASING.md` — release history; versioning rules and release steps
- `docs/API-ENDPOINTS.md` — finalized Student/Admin dashboard endpoint contract against schema
  Phase 1, incl. auth model and the exact schema decisions each deferred endpoint is blocked on
- `topsprep-context` skill — same project context as this file, for use outside Claude Code (e.g.
  claude.ai); keep the two in sync when either changes
