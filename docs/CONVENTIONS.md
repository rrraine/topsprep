# TOPSPREP — Coding & Contribution Conventions (Proposed)

> **Status: proposed defaults, not yet ratified against real code.** No TOPSPREP codebase exists
> yet — these conventions are sensible defaults for the confirmed stack (Next.js + NestJS +
> PostgreSQL/**Prisma** + Redis + Judge0 + draw.io), informed by two real references: NTV360's
> actual NestJS backend conventions (from an internship exercise repo) and NTV360's real Angular
> frontend standards. Backend sections lean directly on the NestJS reference since the stack
> matches exactly; frontend sections borrow _principles_ from the Angular reference (typed
> returns, JSDoc, constants extraction, import ordering) rather than Angular-specific syntax,
> since TOPSPREP uses Next.js/React. **ORM and pre-commit tooling are now decided (§8) — the rest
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
│           ├── auth/          # Shared: Auth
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
└── .husky/                    # Pre-commit hooks (see §9)
```

> Where the real-time adaptive item-routing logic (Zen Mode difficulty/topic-mix, two-tier
> routing) ends up living — inside `progress-sync/` or split into `student/` — is still an open
> decision flagged in `docs/ARCHITECTURE.md` §4. Don't scaffold that logic until it's settled.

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
11. **JSDoc every service method** with `@description` and `@param` per parameter (see §4 for the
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

## 4. Frontend conventions (Next.js / React)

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
8. **No `console.log()` left in committed code** — enforced by the Husky pre-commit hook (§9), not
   just a review-time check.

## 5. Git workflow

The proposal specifies **Agile/Scrum with iterative sprints** across five phases: content bank
construction, adaptive engine development, web app development, practical-task tool integration,
system evaluation. Suggested mapping to git practice:

- `main` — always deployable to the pilot environment.
- `develop` (optional) — integration branch if the team wants a buffer before `main`.
- Feature branches off `develop`/`main`, named `feat/<author>/<description>` or
  `fix/<author>/<description>` (kebab-case, ≤50 chars, `<author>` = first initial + last name,
  e.g. `lquezada`).
- One feature branch ≈ one sprint-backlog item where practical, to keep PRs reviewable.
- Squash-merge feature branches; keep `main` history readable per sprint.

Commit/PR message format (**enforced by commitlint via Husky**, see §9 — not just a convention):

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

## 6. Pull request checklist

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
- [ ] Every new function has an explicit return type and JSDoc (Husky will block this on commit,
      but check before pushing to avoid a rejected commit mid-PR)
- [ ] Tests added/updated for the changed logic (unit tests for Progress Sync/Roadmap logic are
      especially high-value given they're the core research contribution)
- [ ] For Admin/content-authoring changes: AI-drafted items still route through Review Queue —
      no auto-publish path introduced
- [ ] For Student-facing UI changes: offline behavior for MCQ/short-answer review is not broken

## 7. Testing conventions

- **Backend**: unit tests for services (especially Progress Sync and Roadmap), mocking the Prisma
  client (`prisma-mock` or a manual mock of the generated client) — cover happy path, not-found
  throws, duplicate-conflict throws, invalid-reference throws. Integration tests for controllers
  hitting a test DB (a separate Prisma-migrated test database, not a mocked one). Progress Sync's
  mastery-estimate accuracy (e.g., AUC on held-out response data) needs a repeatable evaluation
  script, not just ad-hoc manual checks — this is a claim the final report will need to support.
- **Frontend**: component tests for the visualization components (Knowledge Map, Study Profile
  Radar) since their interpretability is an explicit open question the team plans to validate via
  usability testing (SUS ≥70 target) — regressions here directly affect that evaluation.
- **Judge0 integration**: test Execution Service against a local/staging Judge0 instance, not
  production, given the queueing and timeout behavior the SRS calls out.
- **Manual testing baseline**: every module needs a working checklist (endpoints tested via
  Swagger "Try it out" or curl) before it's considered done, regardless of automated coverage.

## 8. Decided (no longer open)

- **ORM: Prisma.** TypeORM is off the table. `packages/db` holds `schema.prisma` and all
  migrations; both `apps/api` and any script that needs direct DB access import the generated
  Prisma Client from there rather than instantiating their own.
- **Pre-commit enforcement: Husky, enabled.** Not convention-only — see §9 for what's wired up.

## 9. Husky pre-commit hooks

Configured in `.husky/pre-commit`, running on every commit (not just in CI) so violations are
caught before they ever reach a PR:

| Check                    | Tool                                                                                                   | Blocks commit on                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Lint + format            | `eslint --fix` + `prettier --write` (via `lint-staged`, staged files only)                             | Unfixable lint errors                                                        |
| No stray `console.log()` | custom `lint-staged` grep/eslint rule                                                                  | Any `console.log()` in staged files (`console.warn`/`console.error` allowed) |
| Commit message format    | `commitlint` with a custom rule matching `[MODULE] <type>: <description>` (§5)                         | Commit messages that don't match the format                                  |
| Type check               | `tsc --noEmit` (staged-package-scoped via Turborepo, not full monorepo, to keep hook speed reasonable) | Type errors in touched packages                                              |

**Not enforced by the hook** (checked in PR review instead, since they need human judgment):
JSDoc completeness/quality, whether a Prisma migration is actually necessary vs. hand-edited,
the module-boundary rules in §3 (Judge0/AI API only through their gateway modules). A stricter
JSDoc-presence lint rule can be added later if the team finds reviewers are missing it often.

## 10. Open items still for the team to decide

- Where the real-time adaptive item-routing logic lives (Progress Sync vs. Student API) — see
  `docs/ARCHITECTURE.md` §4.
- Whether Content Bank's `items` table and Review Queue's review status are the same table
  (shared columns) or two separate Prisma models — see `docs/ARCHITECTURE.md` §8.
- CI provider and minimum required checks before merge to `main` (Husky covers local commits;
  CI still needs to re-run the same checks server-side so a `--no-verify` bypass doesn't slip
  through).
