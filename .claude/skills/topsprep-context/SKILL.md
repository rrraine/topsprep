---
name: topsprep-context
description: Project context for TOPSPREP (formerly NITSPrep), an AI-adaptive web app reviewer for TOPCIT certification prep, built by a 5-person capstone team at Cebu Institute of Technology (team code 2526-sem2-cs342-03). Always consult this skill when writing code, docs, tickets, or answering questions about TOPSPREP's architecture, tech stack, MVP features, scope boundaries, terminology, or design constraints — including anything touching the Student app, Admin panel, adaptive engine, knowledge tracing, Study Roadmap, Knowledge Map, Study Profile Radar, Practical Task Practice Module (Judge0/draw.io), Diagnostic Assessment, Mock Exam, or content-bank/item-authoring work. Use this before proposing features, naming things, writing specs, or making architecture decisions, even if the user doesn't explicitly mention "TOPSPREP" or "the skill" — just "the project," "the app," "the capstone," or a feature name is enough to trigger it.
---

# TOPSPREP Project Context

TOPSPREP is an AI-adaptive **web application** (not mobile) that helps Filipino BSIT/BSCS
students review for the TOPCIT certification exam by personalizing content and progress
feedback to each student's own performance history — never to a leaderboard or peer group.

Use this skill to stay consistent with the team's proposal, SRS, and prior design decisions.
When in doubt about a fact (exact objective wording, reference numbering, exact non-functional
targets), say so and point to `PREPCIT.md` (Software Proposal) or `PREPCIT-SRS.md` (SRS) rather
than guessing.

## Naming

- **Current name: TOPSPREP.** An earlier working name, "NITSPrep," is retired — never use it in
  new deliverables. If old materials say "NITSPrep," treat that as stale.
- Team code: `2526-sem2-cs342-03`. Institution: Cebu Institute of Technology – University.
- The exam is **TOPCIT** (Korea-developed, CHED-administered in the Philippines). Do not confuse
  it with **PhilNITS/ITPEC** — an earlier scoping phase considered PhilNITS and rejected it; the
  project is TOPCIT-only. It's fine to mention PhilNITS/ITPEC as a contrast (e.g., "unlike
  ITPEC/PhilNITS, TOPCIT does not publicly release past exam items"), never as TOPSPREP's target.

## What it is (one line)

A responsive, PWA-installable web app with **two client surfaces** — a Student-facing app and an
Admin panel — sharing one backend and one database, delivering AI-adaptive TOPCIT review across
MCQ/short-answer, coding, and diagramming item types.

## Non-negotiable design principles

1. **No gamification, ever.** No leaderboards, rankings, streak-shaming, badges-as-competition,
   or peer/cohort comparison anywhere in the product. This is a deliberate, literature-grounded
   choice (achievement-goal theory: comparative feedback can harm lower-performing students).
   Progress visualizations (Knowledge Map, Study Profile Radar) compare a student **only to their
   own history**.
2. **No real TOPCIT exam items exist in this system, anywhere.** No public archive of past
   official TOPCIT items exists, and the team has no licensed access to any. Every practice item
   is **originally authored** against the official TOPCIT syllabus/competency framework, not
   sourced from, derived from, or paraphrased from real exam questions. This constraint must
   propagate everywhere: item-authoring tickets, AI item-generation prompts, marketing/UI copy,
   difficulty-calibration logic (calibrated from the app's own pilot response data, not real exam
   statistics), and any claim about "readiness" (framed as estimated readiness on TOPCIT's 5-level
   competency scale, never as a guarantee about the real exam). Flag this if you see anything that
   implies otherwise.
3. **Self-referential progress, not comparative scoring.** Study Profile Radar = current profile
   vs. the student's own baseline/prior session. Knowledge Map = per-node mastery over the
   student's own history. Never introduce a percentile-vs-others or class-rank feature.
4. **Reference-lesson content rights are unverified.** Redistribution/display rights for official
   TOPCIT syllabus excerpts have not been confirmed with the administering body. Until verified,
   the "reference lesson" shown in Study Area should be scoped to **link out** to the official
   source rather than reproducing excerpts in-app. Don't build or ship in-app excerpt rendering
   without an explicit go-ahead that rights were cleared.
5. **AI-assisted, human-approved content only.** Every AI-drafted practice item goes through a
   mandatory Admin review/approve/reject queue before it can appear to students. Never design a
   path where AI-generated items publish without human review.

## Tech stack (per `docs/ARCHITECTURE.md` — treat as source of truth until the team changes it)

| Layer                 | Choice                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Student PWA           | Next.js, IndexedDB (offline storage), TanStack Query, Zustand, Recharts (Study Profile Radar), React Flow (Knowledge Map), Monaco Editor (coding items), draw.io (diagramming items) |
| Admin Panel           | Next.js, TanStack Query, Zustand                                                                                                                                                     |
| Backend               | Node.js + NestJS, **modular monolith** — not microservices                                                                                                                           |
| Database              | PostgreSQL via **Prisma** ORM (decided — not TypeORM), pinned to `7.10.0` exact; `@prisma/adapter-pg` driver adapter, mandatory as of Prisma 7                                       |
| Cache / sessions      | Redis (JWT revocation, rate limiting, ephemeral session state)                                                                                                                       |
| Code execution        | Self-hosted Judge0 (Docker), reached only through the Execution Service module                                                                                                       |
| Diagramming           | draw.io / diagrams.net, embedded in iframe/embed mode                                                                                                                                |
| AI content generation | External AI API (e.g., Claude API), reached only through the AI Gateway module                                                                                                       |
| Auth                  | Passport.js (local email/password + optional Google OAuth 2.0) + bcrypt; backend is the sole JWT issuer                                                                              |
| Transport             | HTTPS + JSON everywhere; backend stays **stateless** (session state lives in JWT + Redis, not server memory)                                                                         |

Why modular monolith, not microservices: 5-person team, capstone timeline — this is an explicit,
deliberate scope decision, not a placeholder. Don't propose splitting services without flagging
that it contradicts the SRS constraint.

### Backend module map

Three modules are **publicly reachable**: **Auth API**, **Student API**, **Admin API**. Everything
else is internal-only, called module-to-module: Content Bank, Progress Sync, Roadmap, Execution
Service, Review Queue, AI Gateway.

**Auth is a special case, deliberately.** It's both a public controller (`/auth/login`,
`/auth/register`, `/auth/refresh`, `/auth/google`, `/auth/forgot-password`,
`/auth/reset-password` — unauthenticated by design, since you can't
require a JWT to obtain one) _and_ an internal service that Student API/Admin API call to verify
JWTs and enforce role guards on protected routes. Don't nest Auth's public routes under
`/student` or `/admin` — a user's role isn't known yet at the point of login, which is exactly why
this module exists on its own. If a request implies Auth should live entirely inside Student or
Admin, or entirely hidden as internal-only with no public route, flag it — both are wrong for the
same reason, just in opposite directions.

**Progress Sync owns the adaptive engine.** The real-time adaptive item-selection/routing logic
(Zen Mode difficulty/topic-mix, two-tier domain+item routing) lives inside Progress Sync, not a
separate "Adaptive Engine" module — Progress Sync already recomputes mastery on every response,
so the same module selects the next item immediately after. Use the name **Progress Sync** in
code, tickets, and docs; "Adaptive Engine" is the concept/research contribution, not a module
name.

**Mock Exam is its own internal module (`mock-exam/`).** One attempt per calendar week
(Monday–Sunday, Asia/Manila), counted from the moment it starts and confirmed by the student
first. Every paper follows the official TOPCIT structure — 75 items, 150 minutes, 1000 points,
M1 21 items/365 pts, M2 19/265, M3 18/235, M4 17/135 — aiming at the official type mix with
whatever types the bank holds. Each subject's share of raw points earned is scaled to its
official points for a 0–1000 projected score and a 1–5 readiness level.

**Notifications are their own internal module (`notifications/`).** In-browser only (header bell,
polled; no email/push). Rows are generated from existing data when a user's bell loads, deduped
per user. Student notifications cover only the student's own study — never peer comparison or
streak-shaming; admin Mock Exam notifications are aggregate (no student named).

## User roles

Only **Student** and **Admin** have accounts. IT faculty are an external, non-account-holding
secondary audience for the MVP (may recommend the tool, don't get a Faculty role/dashboard).
Google OAuth sign-ups default to Student role only — never let a client-supplied role claim
grant Admin; role checks are always server-verified against signed JWTs.

## Review modes (Student app)

| Mode           | Item mix                                                                                              | Feedback                                                                             | Notes                                                                                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Study Area** | One syllabus topic, chosen from the Study Roadmap                                                     | Correct answer + reference-lesson link + short AI explanation, shown after each item | Scoped practice                                                                                                                                                                               |
| **Zen Mode**   | Unfiltered, mixed types, effectively endless                                                          | Same per-item feedback as Study Area                                                 | Adaptive engine adjusts difficulty/topic mix in real time (same engine that drives the roadmap — not a separate system)                                                                       |
| **Mock Exam**  | Timed, percentage-scored, simulates the real exam incl. real Judge0 coding + real draw.io diagramming | **No feedback during the attempt** (preserves exam fidelity)                         | AI performance report generated after submission: per-domain breakdown + readiness estimate vs. TOPCIT's 5-level scale; results feed back into Study Roadmap re-ranking like a normal session |

## MVP features (see `FEATURES.md` for the full condensed table)

- Diagnostic Placement Assessment (15–25 items, all-MCQ; diagram literacy tested as
  pseudocode-to-diagram matching, not free-form drawing)
- AI-Guided Study Roadmap (diagnostic results → prioritized, re-ranking topic sequence)
- AI-Adaptive Review Engine (knowledge tracing; two-tier routing: competency-domain level +
  item-difficulty level)
- Knowledge Map (node-graph, per-competency-node mastery, self-referential)
- Study Profile Radar (radar chart, current profile vs. own baseline, self-referential)
- Practical Task Practice Module: coding (Monaco-style editor + Judge0 test cases, plus an AI
  rubric review) and diagramming (draw.io, AI-rubric-graded against a model answer)
- Session History Log (locally-persisted session history, feeds Knowledge Map/Radar trends)
- Admin Content & AI-Assisted Item Authoring Panel (content CRUD, AI-draft → human review queue,
  student account management, aggregate analytics)

**Item types and grading (team decision, Oct 2026 — supersedes the earlier "no essay / no diagram
grading" scoping):** MCQ (5 pts), Short Answer — Identification/Written (10), Description (30),
Performance — Coding/UML Diagram/Case Analysis (40–100). Description and Performance are
AI-rubric-graded through `ai-gateway/`; the AI returns per-criterion match percentages only and
points are computed in code via leniency thresholds. All four types feed BKT mastery; Description/Performance
are reduced to pass/fail at ≥70% of points (`BKT_RUBRIC_PASS_RATIO`), the score itself is kept as-is.

**Scoped out for MVP:** feeding Description/Performance scores into the knowledge-tracing mastery
score (graded and shown, but only MCQ/short-answer feed BKT — combining a rubric score with a
probabilistic estimate is an open measurement question, explicitly future work).

## Key non-functional constraints

- Offline: MCQ/short-answer review must degrade gracefully offline via PWA service-worker
  caching. Coding (Judge0) and diagramming (draw.io) **require an active connection** — don't
  promise offline coding/diagramming practice.
- Performance targets: standard API requests ≤500ms p95 (excludes AI generation / code
  execution calls, which are inherently slower and should be async, non-blocking).
- Judge0 submissions queue rather than reject; show an explicit "queued" state past a 10s wait
  instead of a hanging/unresponsive UI.
- Scale target: ≥1,000 registered accounts, ≥600 practice items, single-instance deployment —
  don't over-engineer for scale beyond this without a stated reason.
- Security: bcrypt password hashing; RBAC via server-verified signed JWTs only; Admins may
  view an individual student's answering data (overview only, Single User Profile) — disclosed in
  the Terms & Conditions students agree to at sign-up; never shown to other students.
  Auth-specific requirements (rate-limit dimensions, refresh-token storage/rotation,
  registration-abuse protection, CORS) are detailed in `docs/ARCHITECTURE.md` §9 and
  `docs/CONVENTIONS.md` §4 — treat these as required, not optional hardening, since `/auth/*` is
  a public, unauthenticated-by-design surface.
- Reliability target during pilot: 99% uptime for backend/DB/Judge0; Judge0 and draw.io need
  extra monitoring attention specifically during scheduled Mock Exam windows, since downtime
  there compromises exam-simulation validity mid-attempt for the affected student.

## Terminology quick reference

- **RRL** = Review of Related Literature (the academic lit-review deliverable, distinct from any
  in-app "reference lesson").
- **Mastery estimate** = the knowledge-tracing model's per-domain probability estimate, not a raw
  score.
- **Readiness estimate** = Mock Exam's post-attempt estimate against TOPCIT's 5-level competency
  scale — always phrased as an estimate from this app's own item bank, never a guaranteed real-exam
  outcome.
- **Content bank** = the authored (not sourced) practice item repository.
- **Two-tier adaptive routing** = domain-level (Technology vs. Business/Strategy) routing,
  combined with item-level difficulty adjustment within a domain.

## When something looks inconsistent

If a request seems to reintroduce gamification/leaderboards, claim access to real past TOPCIT
items, propose a Faculty account role, suggest microservices, or display reference-lesson
excerpts in-app without noting the rights caveat — flag it rather than silently complying, since
these all contradict explicit, deliberate decisions already made by the team.

## Related resources

- `PREPCIT.md` — full Software Proposal (Parts 1–7: Intro, Objectives, Methods, Expected System,
  Discussion, Traceability Matrix, References).
- `PREPCIT-SRS.md` — full Software Requirements Specification.
- `docs/ARCHITECTURE.md` — system diagram, modules, data flow (companion to this skill).
- `docs/CONVENTIONS.md` — proposed coding/contribution conventions for the stack above.
- `docs/DEPLOYMENT.md` — environments (`dev`/`prod`), scale targets, hosting choices, per-environment config.
- `docs/FEATURES.md` — condensed MVP feature reference table.
- `docs/API-ENDPOINTS.md` — finalized Student/Admin dashboard endpoint contract against schema
  Phase 1, incl. auth model and the exact schema decisions each deferred endpoint is blocked on.
- `CHANGELOG.md` + `docs/RELEASING.md` — release history and the versioning/release process.
  SemVer by release, not sprint. Pre-1.0 now, `1.0.0` = Pebble rebrand. Tags only on `main`
  (automatic). User-facing changes go under `[Unreleased]` in the same PR.

Other skills for this project (backend/NestJS conventions, frontend/Next.js conventions,
content-authoring rules) can be split out from this one once the team's actual codebase
conventions stabilize — this skill intentionally stays at the project-context level so it applies
everywhere, and narrower skills can layer on top.
