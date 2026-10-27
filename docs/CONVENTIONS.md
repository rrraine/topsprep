# TOPSPREP — Coding & Contribution Conventions (Proposed)

> **Status: proposed defaults, not yet ratified against real code.** No TOPSPREP codebase exists
> yet — these conventions are sensible defaults for the confirmed stack (Next.js + NestJS +
> PostgreSQL/**Prisma** + Redis + Judge0 + draw.io), informed by two real references: NTV360's
> actual NestJS backend conventions (from an internship exercise repo) and NTV360's real Angular
> frontend standards. Backend sections lean directly on the NestJS reference since the stack
> matches exactly; frontend sections borrow _principles_ from the Angular reference (typed
> returns, JSDoc, constants extraction, import ordering) rather than Angular-specific syntax,
> since TOPSPREP uses Next.js/React. **ORM and pre-commit tooling are now decided (§9) — the rest
> is still adopt/edit/override territory once real code exists.** Once conventions are settled,
> this is a good candidate to split into `topsprep-backend-conventions` /
> `topsprep-frontend-conventions` skills so Claude can enforce them automatically.

## 1. Repository shape

Turborepo monorepo, keeping both Next.js clients, the NestJS backend, and shared types in one
place so the shared services and DB schema don't drift out of sync with either frontend. Module
folders under `apps/api/src/` match the team's Shared Services architecture diagram:

```
topsprep/
├── apps/
│   ├── student/               # Next.js Student PWA
│   ├── admin/                 # Next.js Admin panel
│   └── api/                   # NestJS backend (modular monolith)
│       └── src/
│           ├── student/       # Student API module
│           ├── admin/         # Admin API module
│           ├── auth/          # Shared: Auth (also fronts public /auth/* routes — see docs/ARCHITECTURE.md §3)
│           ├── content-bank/  # Shared: Content Bank
│           ├── progress-sync/ # Shared: Progress Sync (mastery/response log)
│           ├── roadmap/       # Shared: Roadmap
│           ├── ai-gateway/    # Shared: AI Gateway
│           ├── execution/     # Shared: Execution Service (Judge0 client)
│           └── review-queue/  # Shared: Review Queue
├── packages/
│   ├── ui/                    # Shared React component library
│   ├── types/                 # Shared TypeScript types/interfaces/DTOs
│   └── db/                    # Prisma schema + migrations, imported by apps/api only
├── docs/                      # ARCHITECTURE.md, CONVENTIONS.md, FEATURES.md, etc.
├── infra/                     # Judge0 docker-compose, deployment config
└── .husky/                    # Pre-commit hooks (see §10)
```

> The real-time adaptive item-routing logic (Zen Mode difficulty/topic-mix, two-tier routing)
> lives inside `progress-sync/`, not split into `student/` — decided, see `docs/ARCHITECTURE.md`
> §4. The module is scaffolded; the routing logic itself is still a follow-up ticket.

## 2. Naming conventions

| What                                | Convention                                                                         | Example                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| NestJS modules/classes              | PascalCase, suffix by role                                                         | `ProgressSyncService`, `RoadmapController`, `CreateItemDto`        |
| NestJS files                        | kebab-case, suffix by role                                                         | `progress-sync.service.ts`, `create-item.dto.ts`, `item.entity.ts` |
| NestJS folders per module           | `dto/`, `entities/`, then `*.controller.ts`, `*.service.ts`, `*.module.ts`         | `content-bank/dto/create-item.dto.ts`                              |
| React components                    | PascalCase                                                                         | `KnowledgeMap.tsx`, `StudyProfileRadar.tsx`                        |
| React hooks                         | camelCase, `use` prefix                                                            | `useMasteryEstimate.ts`                                            |
| TS interfaces (payload/data shapes) | suffixed `.interface.ts`, PascalCase                                               | `mastery-estimate.interface.ts` → `MasteryEstimate`                |
| TS `type`                           | reserved for unions/utility types only                                             | `type ReviewMode = 'study' \| 'zen' \| 'mock'`                     |
| Constants                           | own `constants/` folder, ALL_CAPS export                                           | `constants/roadmap.constant.ts` → `ROADMAP_RERANK_WEIGHTS`         |
| Prisma models                       | PascalCase singular (Prisma convention)                                            | `model PracticeItem`, `model MasteryEstimate`                      |
| DB tables (via `@@map`)             | snake_case, plural                                                                 | `practice_items`, `mastery_estimates`, `mock_exam_attempts`        |
| DB columns (via `@map`)             | snake_case                                                                         | `competency_domain`, `difficulty_tier`                             |
| REST routes                         | kebab-case, versioned                                                              | `/api/v1/study-roadmap`, `/api/v1/mock-exam/attempts`              |
| Env vars                            | SCREAMING_SNAKE_CASE, prefixed by concern                                          | `JUDGE0_BASE_URL`, `AI_API_KEY`, `DATABASE_URL`                    |
| Branch names                        | `feat/<author>/<description>`, `fix/<author>/<description>`, kebab-case, ≤50 chars | `feat/lquezada/knowledge-map-node-graph`                           |

**Database column naming is confirmed and enforced, not aspirational.** Every table column is
snake_case at the database level, full stop — `@map` a camelCase Prisma field to its snake_case
column on every model, no exceptions for tables added later. The init migration shipped
`"createdAt"`/`"updatedAt"` in camelCase on `users` because this rule wasn't yet being enforced at
review time; migration `20260830100000_user_password_nullable_and_snake_case` renamed both columns
to `created_at`/`updated_at` in place (`RENAME COLUMN`, not drop+add, so existing rows keep their
values) once the drift was caught. Treat that as the one grandfathered exception that got fixed,
not as precedent for skipping `@map` on a new model — a PR adding a table without snake_case
columns should be rejected in review. Full schema and the incident writeup: `docs/DATA-MODEL.md`
Part 6.

**Native column types are confirmed and enforced, not aspirational**, same standing as the
snake_case rule above:

- **Primary keys are `uuid`, generated with `@default(uuid(7)) @db.Uuid`** — never `text`/`String`
  with no native type, and never `uuid(4)`. `uuid(7)` is time-ordered, which gives far better
  B-tree index locality on insert-heavy tables than `uuid(4)`; mixing v7 with older v4 values in
  the same column is valid, so this never blocks a later migration.
- **Every `email` column is `@db.Citext`**, for case-insensitive uniqueness (`Aaron@x.com` and
  `aaron@x.com` must not both be able to register). Requires
  `CREATE EXTENSION IF NOT EXISTS citext;` — Prisma 7.10.0 rejects the datasource-level
  `extensions = [citext]` shortcut without enabling the `postgresqlExtensions` preview feature,
  which is out of scope while Prisma is pinned exact (§9), so add the `CREATE EXTENSION` line by
  hand to the generated migration instead.
- **Every timestamp is `@db.Timestamptz(3)`**, never bare `DateTime`/`timestamp`. When converting
  an existing naive `timestamp` column, the generated migration's bare `ALTER COLUMN ... TYPE
timestamptz(3)` must be hand-edited to add `USING <column> AT TIME ZONE 'UTC'` — without it,
  Postgres reinterprets existing values in the server's local zone and silently shifts every row.

The `users` table originally shipped `id`/`email` as plain `text` and both timestamps as
`timestamp(3)` with no timezone; migration `20260830120000_add_google_id` corrected all three
while `users` was still the only table. Full incident writeup: `docs/DATA-MODEL.md` Part 6.

**Terminology consistency** (see `topsprep-context` skill for the full list) — use these exact
terms in code, comments, and API field names, not synonyms:

- `masteryEstimate` (not "score" or "level") for the KT model's per-domain probability.
- `readinessEstimate` for the Mock Exam post-attempt estimate.
- `contentBank` / `practiceItem` for authored items (never "exam questions" or "past items").
- `competencyDomain` for Technology vs. Business/Strategy routing (not "category" or "subject").

## 3. Backend conventions (NestJS + Prisma)

These are non-negotiable rules, not style preferences — mirrors NTV360's real backend repo
conventions, adapted to TOPSPREP's Shared Services modules (Auth, Content Bank, Progress Sync,
Roadmap, AI Gateway, Execution Service, Review Queue) plus the Student API / Admin API layer.

1. **Schema changes only through `prisma migrate dev` (local) / `prisma migrate deploy`
   (CI/prod), never hand-edited SQL or manual DB console changes.** The Prisma schema in
   `packages/db/schema.prisma` is the single source of truth for the data model.
2. **Never store a plaintext password.** Hash with `bcrypt.hash(password, 10)` before saving.
   Never re-hash an already-hashed value on update — only hash if the update DTO actually
   includes a new `password` field.
3. **Never return `password` in any API response.** Exclude it explicitly in every Prisma
   `select`/`omit` on the `User` model rather than relying on a global default — Prisma has no
   column-level `select: false` equivalent to TypeORM, so this has to be enforced per query. A
   shared `userSafeSelect` constant (excluding `password`) is the recommended pattern — don't
   hand-write the exclusion list per call site.
4. **Controllers stay thin.** HTTP concerns only — route params, status codes, request/response
   shape. Business logic, Prisma calls, and calls into other Shared Services modules belong in
   services.
5. **Separate `Create*Dto` / `Update*Dto` per resource.** `Update*Dto extends
PartialType(Create*Dto)`, importing `PartialType` from `@nestjs/swagger` (not
   `@nestjs/mapped-types`) so Swagger metadata carries over.
6. **Global `ValidationPipe({ whitelist: true, transform: true })`** set once in `main.ts` — don't
   stack per-route validation pipes on top of it.
7. **Use NestJS built-in exceptions, never raw `Error` or hand-rolled HTTP responses:**
   - `NotFoundException` — item/roadmap/user not found (map from Prisma's `P2025` error)
   - `ConflictException` — duplicate email, duplicate item conflict (map from Prisma's `P2002`
     unique-constraint error)
   - `BadRequestException` — malformed diagnostic-pretest submission, referenced entity doesn't
     exist, invalid Mock Exam state transition
8. **Never leak raw DB/internal error messages to the client.** Catch Prisma's
   `PrismaClientKnownRequestError` codes explicitly and translate them to the exceptions above;
   let NestJS's default exception filter handle anything unexpected — no stack traces or raw
   Prisma errors in responses.
9. **Judge0 is only ever called through Execution Service, and the external AI API only ever
   through AI Gateway** — never imported directly into Student API, Admin API, or any other
   Shared Services module's controller/service. This keeps "only one module talks to each
   external dependency" enforceable in code, not just in docs.
10. **Execution Service stays context-agnostic.** It always returns pass/fail per test case; it's
    the _caller's_ job (Student API) to withhold that result from the student during a Mock Exam
    attempt. Don't build exam-mode branching into Execution Service itself.
11. **JSDoc every service method** with `@description` and `@param` per parameter (see §5 for the
    shared reference pattern with the frontend).
12. **Explicit return types on every function** — never left to inference, same rule as frontend.
    For Prisma query results, prefer generating/importing the Prisma-generated type
    (`Prisma.PracticeItemGetPayload<...>`) over hand-writing a duplicate interface.

### Scope-fencing pattern

When a module is architecturally risky or foundational (e.g., Progress Sync's mastery-recompute
logic and whatever ends up owning adaptive item routing, Auth), treat it like NTV360's own
internal convention of fencing off harder work until prerequisites are solid: don't start on it
until the modules it depends on (Content Bank CRUD, Diagnostic Pretest flow) are working and
manually tested. State this explicitly in the module's own README or ticket, not just tribal
knowledge.

## 4. Security conventions (Auth API / Auth service)

Full reasoning lives in `docs/ARCHITECTURE.md` §9; this is the enforceable checklist version.
Applies whenever a change touches `auth/` or anything that consumes its guard.

1. **Passwords**: bcrypt only, never a reversible scheme.
2. **Role checks**: always server-verified against a signed JWT. A client-supplied role claim is
   never trusted, anywhere, for any route.
3. **Access tokens**: short-lived, kept in memory client-side (not `localStorage`/IndexedDB).
4. **Refresh tokens**: `httpOnly` + `Secure` + `SameSite=Strict` cookie; single-use, rotated on
   every refresh; previous token invalidated on rotation.
5. **Login/registration rate limiting**: both per-IP and per-account, with backoff — never just
   one dimension.
6. **Registration**: require email verification before an account is fully active; bot-check
   (e.g., CAPTCHA) on `/auth/register` since it's an unauthenticated public endpoint by design.
7. **Password reset**: single-use, short-expiry tokens, same handling as refresh tokens —
   `PasswordResetService` (Redis `setWithTtl`/`takeOnce`, never a Prisma row), 30-minute default
   TTL. `POST /auth/forgot-password` always returns the same generic response regardless of
   whether the email matched an account. `POST /auth/reset-password` revokes every existing
   session on success and never issues a new one (flow is reset → login).
8. **CORS**: Auth API's CORS policy is locked to known client origins only — never wildcarded.
9. **Public vs. internal split**: Auth API (public controller: `/auth/login`, `/auth/register`,
   `/auth/refresh`, `/auth/google`, `/auth/forgot-password`, `/auth/reset-password`) and the Auth
   service (internal, used as a route guard by Student API / Admin API) are two faces of the same
   module — implement both, don't collapse one
   into the other. If a future module needs this same public+internal shape, follow this pattern
   rather than improvising a new one.

## 5. Frontend conventions (Next.js / React)

Principles below are adapted from NTV360's real Angular standards — same underlying values
(explicit types, documented functions, DRY, no dumped utility-class soup), translated to
Next.js/React idioms rather than Angular syntax.

1. **Explicit return types on every function** — never left to inference.
2. **JSDoc on every non-trivial function/hook**, `@description` + `@param` per parameter.
3. **Interfaces for data/payload shapes, in `packages/types`**, suffixed `.interface.ts`. Reserve
   `type` for unions and utility types. Where a shape mirrors a Prisma model 1:1, prefer importing
   the Prisma-generated type into `packages/types` and re-exporting/narrowing it, rather than
   hand-duplicating the fields.
4. **Constants extracted to a `constants/` folder**, ALL_CAPS export names — never inline large
   arrays/config objects directly in a component.
5. **Import ordering**, top to bottom:
   1. Framework imports (`next/*`, `react`)
   2. Third-party and shared-core imports (external libraries, `packages/ui`, `packages/types`)
   3. Local imports (relative paths — `./constants`, `../utils`)
6. **Keep components DRY** — extract repeated logic to shared utils/hooks; check `packages/ui`
   before writing a new shared component from scratch.
7. **Separate raw-API-response mapping from component logic.** Map API responses (e.g. Progress
   Sync mastery updates, Roadmap re-ranks) in a dedicated mapping function so the component/hook
   body that renders Knowledge Map / Study Profile Radar stays concise and testable independent
   of the fetch layer.
8. **No `console.log()` left in committed code** — enforced by the Husky pre-commit hook (§10), not
   just a review-time check.

### Notification panel pattern

Every top-level page in both apps shows a notification bell, backed by one shared component pair
(`NotificationBell`/`NotificationPanel` in `packages/ui/src/components/notifications/`) but two
separate per-app data sources — notification _content_ is role-specific (a student sees streak/
countdown/tip notifications, an admin sees different ones) even though the panel UI isn't. Follow
this exact shape when wiring a bell into a new page rather than improvising a variant:

1. **Data layer stays per-app, duplicated on purpose.** Each app owns its own
   `lib/notifications-api.ts` (fetch + `mapNotificationsOverviewResponse` + `EMPTY_*` fallback) and
   `app/constants/notifications.constant.ts` (`NOTIFICATIONS_OVERVIEW_ENDPOINT`, pointing at
   `/student/notifications/overview` or `/admin/notifications/overview`). Only the _types_
   (`NotificationItem`, `NotificationsOverview`, `NotificationIconKind`) live shared in
   `@topsprep/types` — don't collapse the two API files into one shared module, and don't add a
   third copy for a new page; reuse the existing per-app hook.
2. **Validate every item field, not just that `items` is an array.** `NotificationPanel` looks up
   `ICON_META[item.icon]` with no fallback — an unrecognized `icon` value throws on destructure and
   crashes the header on every page, not just the panel. `mapNotificationsOverviewResponse` must
   filter with a per-item type guard (mirroring `isValidRecentSession` in `practice-api.ts` /
   `isValidModuleSummary` in `study-plan-api.ts`) that checks `id`/`title`/`description`/
   `timestampLabel` are strings, `isRead` is a boolean, and `icon` is one of the 5 valid
   `NotificationIconKind` values, dropping anything that fails rather than letting it through
   shallow-spread. (Tracked as an open gap against the two existing copies — see
   `docs/TO-RESOLVE.md` #16 — fix it there first if touching either file before writing a new one.)
3. **Call `useNotificationsOverview()` from that app's own `lib/hooks/`, destructuring `data`,
   `markAllRead`, and `error`.** Never drop `error` — it must reach the bell (see step 4), the same
   way every other overview hook's `error` gets surfaced on its own page.
4. **Render the bell through the right integration point, not a hand-rolled one:**
   - The dashboard/welcome-hero page in each app → `WelcomeGoalCard`'s `notificationItems` /
     `onMarkAllRead` / `notificationsHaveError` props (uses `NotificationBell`'s `"inverted"`
     variant for the dark hero background).
   - Any plain-title page (Study Plan, Practice Area, and similar future pages) →
     `PageHeader`'s equivalent props.
   - Anywhere else → `NotificationBell` directly with `items`, `onMarkAllRead`, and
     `hasError={Boolean(error)}`.
5. **Always pass `Boolean(<hook's error>)` into the `hasError`/`notificationsHaveError` prop from
   step 4**, whichever integration point is used. This is what makes the panel show "Couldn't load
   notifications" instead of silently rendering the same empty state as "no notifications yet" —
   without it, a real fetch failure gives the student/admin no signal at all.

## 6. Git workflow

The proposal specifies **Agile/Scrum with iterative sprints** across five phases: content bank
construction, adaptive engine development, web app development, practical-task tool integration,
system evaluation. Suggested mapping to git practice:

- `main` — production. Auto-deploys to prod, and the only branch that gets `vX.Y.Z` release tags.
- `development` — integration branch, auto-deploys to the dev environment. Merges into `main`
  through a release PR (see `docs/RELEASING.md`).
- `release/<version>` (optional, short-lived) — freeze branch cut from `development` for a big or
  risky release; fix-only PRs target it, then it merges into `main` (`docs/RELEASING.md` §4a).
- Feature branches off `develop`/`main`, named `feat/<author>/<description>` or
  `fix/<author>/<description>` (kebab-case, ≤50 chars, `<author>` = first initial + last name,
  e.g. `lquezada`).
- One feature branch ≈ one sprint-backlog item where practical, to keep PRs reviewable.
- Squash-merge feature branches; keep `main` history readable per sprint.

Commit/PR message format (**enforced by commitlint via Husky**, see §10 — not just a convention):

```
[module] <type>: <Sentence case description>
```

Examples:

```
[ROADMAP] feat: Re-rank topics after mock exam submission
[EXECUTION] fix: Surface queued state after 10s wait
[ARCHITECTURE] docs: Add AI item-authoring data flow
```

A short consistent prefix (`[AUTH]`, `[CONTENT-BANK]`, `[PROGRESS-SYNC]`, `[ROADMAP]`,
`[AI-GATEWAY]`, `[EXECUTION]`, `[REVIEW-QUEUE]`, `[ADMIN]`, `[SETUP]`) stands in for a formal
ticket ID unless the team adopts one.

### Versioning & releases

SemVer, versioned by release (not sprint). Release commits use
`[RELEASE] chore: Release vX.Y.Z`. Tags are created only on `main`, by the Release workflow. Full
process and `CHANGELOG.md` format rules: `docs/RELEASING.md`.

### Commit attribution

The team does not want `Co-Authored-By: Claude ...` or `Claude-Session: ...` trailers in commits
or PRs — Claude Code adds both by default when it creates a commit, and they'd otherwise land on
every AI-assisted commit regardless of the `[MODULE] <type>:` format above. Suppress both via
`.claude/settings.json` in the repo root (checked into Git, applies to the whole team):

```json
{
  "attribution": {
    "commit": "",
    "pr": ""
  },
  "sessionUrl": false
}
```

As a backstop (a known Claude Code issue lets `Claude-Session:` slip through the `sessionUrl`
setting on some versions — anthropics/claude-code#77830), also strip either trailer in the
existing `.husky/commit-msg` hook (§10) so it's caught regardless of what Claude Code injects:

```bash
sed -i.bak '/^Co-Authored-By:.*Claude/d; /^Claude-Session:/d' "$1"
rm -f "$1.bak"
```

## 7. Pull request checklist

Before requesting review, confirm:

- [ ] Touches only one module/concern where possible (Student API changes don't leak into Admin
      API changes in the same PR, etc.)
- [ ] No gamification/leaderboard/peer-comparison logic introduced (design principle #1 in
      `topsprep-context`)
- [ ] No code implies or requires real historical TOPCIT exam items (design principle #2)
- [ ] New/changed API routes documented (Swagger annotations in NestJS, or updated `docs/`)
- [ ] DB schema changes ship as a Prisma migration (`prisma migrate dev`), not a hand-edited
      schema push
- [ ] Password field never surfaced in a response — verified by actually checking the response
      body, not just the Prisma `select`/`omit` clause
- [ ] Judge0 calls go through Execution Service and AI API calls go through AI Gateway only —
      never called directly from another module — and both stay async, non-blocking
- [ ] Mock Exam feedback-suppression logic lives in the caller (Student API), not in Execution
      Service itself
- [ ] New env vars added to `.env.example` with a one-line comment
- [ ] User-facing change? Added a line under `## [Unreleased]` in `CHANGELOG.md`
      (`docs/RELEASING.md` §3). Don't touch version numbers or tags in a feature PR.
- [ ] Every new function has an explicit return type and JSDoc (Husky will block this on commit,
      but check before pushing to avoid a rejected commit mid-PR)
- [ ] Tests added/updated for the changed logic (unit tests for Progress Sync/Roadmap logic are
      especially high-value given they're the core research contribution)
- [ ] For Admin/content-authoring changes: AI-drafted items still route through Review Queue —
      no auto-publish path introduced
- [ ] For Student-facing UI changes: offline behavior for MCQ/short-answer review is not broken
- [ ] For Auth changes: satisfies the security conventions in §4 (rate-limit dimensions, token
      storage/rotation, CORS) — don't merge an Auth change without checking this explicitly

## 8. Testing conventions

- **Backend**: unit tests for services (especially Progress Sync and Roadmap), mocking the Prisma
  client (`prisma-mock` or a manual mock of the generated client) — cover happy path, not-found
  throws, duplicate-conflict throws, invalid-reference throws. Integration tests for controllers
  hitting a test DB (a separate Prisma-migrated test database, not a mocked one). Progress Sync's
  mastery-estimate accuracy (e.g., AUC on held-out response data) needs a repeatable evaluation
  script, not just ad-hoc manual checks — this is a claim the final report will need to support.
- **Frontend**: component tests for the visualization components (Knowledge Map, Study Profile
  Radar) since their interpretability is an explicit open question the team plans to validate via
  usability testing (SUS ≥70 target) — regressions here directly affect that evaluation.
- **Auth**: test the security requirements in §4 / `docs/ARCHITECTURE.md` §9 directly, not just
  the happy path — e.g. a test asserting a used refresh token is rejected on reuse, a test
  asserting per-account rate limiting kicks in independent of source IP.
- **Judge0 integration**: test Execution Service against a local/staging Judge0 instance, not
  production, given the queueing and timeout behavior the SRS calls out.
- **Manual testing baseline**: every module needs a working checklist (endpoints tested via
  Swagger "Try it out" or curl) before it's considered done, regardless of automated coverage.

## 9. Decided (no longer open)

- **ORM: Prisma, pinned to `7.10.0` exact.** TypeORM is off the table. `packages/db` (package
  name `@topsprep/db`) holds `schema.prisma`, `prisma.config.ts`, and all migrations; both
  `apps/api` and any script that needs direct DB access import the built `@topsprep/db` package
  rather than instantiating their own client. Prisma 8 was still an RC (not GA) when this was
  decided — revisit once it ships stable, using Prisma's documented parallel-run upgrade path
  rather than a hard cutover.
- **Driver adapter: `@prisma/adapter-pg`.** Mandatory as of Prisma 7 (no more bare `new
PrismaClient()`). `apps/api/src/prisma/prisma.service.ts` constructs it from `DATABASE_URL`
  (the pooled connection in dev/prod). Migrations use a separate `DIRECT_URL` (unpooled) — see
  `docs/DEPLOYMENT.md` §5.
- **Pre-commit enforcement: Husky, enabled.** Not convention-only — see §10 for what's wired up.

## 10. Husky pre-commit hooks

Configured in `.husky/pre-commit`, running on every commit (not just in CI) so violations are
caught before they ever reach a PR:

| Check                    | Tool                                                                                                   | Blocks commit on                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Lint + format            | `eslint --fix` + `prettier --write` (via `lint-staged`, staged files only)                             | Unfixable lint errors                                                        |
| No stray `console.log()` | custom `lint-staged` grep/eslint rule                                                                  | Any `console.log()` in staged files (`console.warn`/`console.error` allowed) |
| Commit message format    | `commitlint` with a custom rule matching `[MODULE] <type>: <description>` (§6)                         | Commit messages that don't match the format                                  |
| Type check               | `tsc --noEmit` (staged-package-scoped via Turborepo, not full monorepo, to keep hook speed reasonable) | Type errors in touched packages                                              |

**Not enforced by the hook** (checked in PR review instead, since they need human judgment):
JSDoc completeness/quality, whether a Prisma migration is actually necessary vs. hand-edited,
the module-boundary rules in §3 (Judge0/AI API only through their gateway modules). A stricter
JSDoc-presence lint rule can be added later if the team finds reviewers are missing it often.

## 11. Open items still for the team to decide

- CI provider and minimum required checks before merge to `main` (Husky covers local commits;
  CI still needs to re-run the same checks server-side so a `--no-verify` bypass doesn't slip
  through).

> Content Bank/Review Queue's table split (formerly listed here) is decided — see `docs/DATA-MODEL.md`
> D1.

## 12. Gap-scanning workflow (`docs/TO-RESOLVE.md`)

`docs/TO-RESOLVE.md` is the standing log of known-but-unresolved gaps across the codebase (Auth
hardening items, FE empty-state regressions, etc. — see its existing entries). It's a required
step around every implementation task, not an optional check:

1. **Before starting implementation**, scan `docs/TO-RESOLVE.md` for any open entry that conflicts
   with or blocks the change about to be made — e.g. an unresolved gap in a module the new work
   depends on, or a documented decision/constraint the new work would contradict. If one is found,
   **do not proceed with implementation.** Raise it explicitly and recommend escalating it to the
   team rather than resolving it unilaterally, then wait for the team's verdict before writing any
   code. Only continue once that verdict comes back.
2. **After finishing implementation**, scan the change itself for gaps it introduces or leaves
   open — regressions against documented empty-state/design intent, pieces the ticket doesn't
   cover, new coverage gaps — and append them to `docs/TO-RESOLVE.md`, following the file's
   existing format: numbered `## N. [MODULE] <short title>` entries with rationale and affected
   file references, grouped under a `---`-separated intro paragraph when they come from a new
   batch of commits.

## 13. Agentic AI tool workflow

Applies to any agentic AI coding tool (Claude Code included) working in this repo:

1. **Surface findings before touching code.** When asked to review, audit, or check something,
   report what was found — the issue, its location, and its impact — before proposing anything.
   Don't fold a review and a fix into one silent pass.
2. **Propose/suggest/recommend the fix next, as a separate step.** Lay out the intended change
   (what will be edited, and how) so it can be evaluated on its own, before any file is written.
3. **Always ask for permission before implementing.** Wait for an explicit go-ahead on the
   proposed fix before editing, even when the fix looks small or obvious. This applies per task —
   approval for one fix is not standing approval for the next one.
