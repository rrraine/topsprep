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
MCQ, short answer, descriptive, and critical thinking item types. (Coding and diagramming items —
Judge0/draw.io — are scoped out for now; see Non-negotiable design principles/Item types below.)

## Non-negotiable design principles

1. **No gamification, ever.** No leaderboards, rankings, streak-shaming, badges-as-competition,
   or peer/cohort comparison anywhere in the product. This is a deliberate, literature-grounded
   choice (achievement-goal theory: comparative feedback can harm lower-performing students).
   Progress visualizations (Knowledge Map, Study Profile Radar) compare a student **only to their
   own history**.
2. **No real TOPCIT exam items exist in this system, anywhere — one sanctioned exception.**
   (Developer-confirmed 2026-11-24: the team's TOPCIT Simulation Exam question set may be
   reproduced for the fixed-paper "Official TOPCIT Mock Simulation Exam" only; it is never
   committed to git, its items stay marked as simulation-set items, and no other real item may
   be used. See `CLOSED_DECISIONS.md`. Everything below applies to every other item.) No public archive of past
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

| Layer                 | Choice                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Student PWA           | Next.js, TanStack Query, Zustand, Recharts (Study Profile Radar), React Flow (Knowledge Map); installable but **online-only** (no offline sync/reconciliation — see Key non-functional constraints); Monaco Editor and draw.io are in the codebase but currently unused by any live item type — held for a future practice-compiler/diagramming-tool feature |
| Admin Panel           | Next.js, TanStack Query, Zustand                                                                                                                                                                                                                                                                                                                             |
| Backend               | Node.js + NestJS, **modular monolith** — not microservices                                                                                                                                                                                                                                                                                                   |
| Database              | PostgreSQL via **Prisma** ORM (decided — not TypeORM), pinned to `7.10.0` exact; `@prisma/adapter-pg` driver adapter, mandatory as of Prisma 7                                                                                                                                                                                                               |
| Cache / sessions      | Redis (JWT revocation, rate limiting, ephemeral session state)                                                                                                                                                                                                                                                                                               |
| Code execution        | Self-hosted Judge0 (Docker), reached only through the Execution Service module                                                                                                                                                                                                                                                                               |
| Diagramming           | draw.io / diagrams.net, embedded in iframe/embed mode                                                                                                                                                                                                                                                                                                        |
| AI content generation | External AI API (e.g., Claude API), reached only through the AI Gateway module                                                                                                                                                                                                                                                                               |
| Auth                  | Passport.js (local email/password + optional Google OAuth 2.0) + bcrypt; backend is the sole JWT issuer                                                                                                                                                                                                                                                      |
| Transport             | HTTPS + JSON everywhere; backend stays **stateless** (session state lives in JWT + Redis, not server memory)                                                                                                                                                                                                                                                 |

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

**Mock Exam is its own internal module (`mock-exam/`).** Unlimited attempts (the weekly limit was
removed 2026-10-31 — see `CLOSED_DECISIONS.md`); only one can be in progress at a time, and the
student confirms before starting. Every paper follows the official TOPCIT structure — 75 items,
150 minutes, 1000 points,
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

All three modes count toward mastery (BKT recompute runs on Zen, Study Area/Targeted, and Mock
Exam responses alike — `progress-sync/`'s `loadTopicObservations` doesn't filter by session mode).
Mock Exam responses are evidence-only, though: its `LEARNING_MODES` set only covers Zen/Targeted,
so a Mock Exam answer updates the estimate but skips the P(T) learning-transition step (consistent
with "no feedback during the attempt").

| Mode           | Item mix                                                                                                                                                      | Feedback                                                                             | Notes                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Study Area** | One syllabus topic, chosen from the Study Roadmap                                                                                                             | Correct answer + reference-lesson link + short AI explanation, shown after each item | Scoped practice (internal mode name: `TARGETED`)                                                                                                                                              |
| **Zen Mode**   | Unfiltered, mixed types, effectively endless                                                                                                                  | Same per-item feedback as Study Area                                                 | Adaptive engine adjusts difficulty/topic mix in real time (same engine that drives the roadmap — not a separate system)                                                                       |
| **Mock Exam**  | Timed, percentage-scored, simulates the real exam using whatever item types the content bank currently holds (MCQ/short answer/descriptive/critical thinking) | **No feedback during the attempt** (preserves exam fidelity)                         | AI performance report generated after submission: per-domain breakdown + readiness estimate vs. TOPCIT's 5-level scale; results feed back into Study Roadmap re-ranking like a normal session |

## MVP features (see `FEATURES.md` for the full condensed table)

- Pre-Assessment / Diagnostic (renamed from "Diagnostic Placement Assessment" 2026-11-01; routes
  are `/student/pre-assessment*`, not `/practice/diagnostic-items`). Fixed set of 20 MCQ items
  from `content-bank/pre-assessment/pre-assessment.json` (not a random sample — the old
  content-bank diagnostic sampler was cut in the 2026-10-31 rewrite); diagram literacy shown as a
  Mermaid-rendered context block on an otherwise-MCQ item, not free-form drawing
- AI-Guided Study Roadmap (pre-assessment results → prioritized, re-ranking topic sequence)
- AI-Adaptive Review Engine (knowledge tracing; two-tier routing: domain level (Zen only, M1–M4
  mastery-gap weighted) + item level (topic weighted the same way, then recency — no stored
  difficulty rating, that column was dropped 2026-10-31))
- Knowledge Map (node-graph, per-competency-node mastery, self-referential)
- Study Profile Radar (radar chart, current profile vs. own baseline, self-referential)
- Session History Log (server-persisted session history — no local/IndexedDB storage since the
  2026-11-03 online-only scope change; feeds Knowledge Map/Radar trends)
- Admin Content & AI-Assisted Item Authoring Panel (content CRUD, AI-draft → human review queue,
  student account management, aggregate analytics)

**Not in MVP scope — kept in the codebase for later:** the Practical Task Practice Module
(coding via Monaco + Judge0, diagramming via draw.io). Coding/UML-Diagram/Case-Analysis item
types are cut from the schema (confirmed 2026-11-03, reaffirming the 2026-10-31 cut) — `execution/`
(Judge0) and the draw.io embed have no backing item type, retained specifically for a future
practice-compiler feature and a future diagramming-tool feature, not speculative dead code. See
`CLOSED_DECISIONS.md` (DATABASE).

**Item types and grading (current):** MCQ (5 pts), Short Answer — Identification/Written (10),
Description (30), Critical Thinking (one of the bank's 40/60/80/100 tiers). Description and
Critical Thinking are AI-rubric-graded through `ai-gateway/`; the AI returns per-criterion match
percentages only and points are computed in code via leniency thresholds. All four types feed BKT
mastery; Description/Critical Thinking are reduced to pass/fail at ≥70% of points
(`BKT_RUBRIC_PASS_RATIO`), the score itself is kept as-is.

## Key non-functional constraints

- **Online-only (2026-11-03 scope change):** TOPSPREP dropped offline reconciliation/sync-queue
  logic entirely. The PWA is still installable, but every review mode **requires an active
  connection** — don't promise or design offline practice for any item type.
- Performance targets: standard API requests ≤500ms p95 (excludes AI generation / code
  execution calls, which are inherently slower and should be async, non-blocking).
- Judge0 submissions queue rather than reject; show an explicit "queued" state past a 10s wait
  instead of a hanging/unresponsive UI. (Applies once the future coding feature uses `execution/`
  for real — see MVP features above.)
- Scale target: ≥1,000 registered accounts, ≥600 practice items, single-instance deployment —
  don't over-engineer for scale beyond this without a stated reason.
- Security: bcrypt password hashing; RBAC via server-verified signed JWTs only; Admins may
  view an individual student's answering data (overview only, Single User Profile) — disclosed in
  the Terms & Conditions students agree to at sign-up; never shown to other students.
  Auth-specific requirements (rate-limit dimensions, refresh-token storage/rotation,
  registration-abuse protection, CORS) are detailed in `docs/ARCHITECTURE.md` §9 and
  `docs/CONVENTIONS.md` §4 — treat these as required, not optional hardening, since `/auth/*` is
  a public, unauthenticated-by-design surface.
- Reliability target during pilot: 99% uptime for backend/DB; a Mock Exam attempt in progress
  needs extra monitoring attention, since downtime there compromises exam-simulation validity
  mid-attempt for the affected student. (Judge0/draw.io uptime will matter once the future
  coding/diagramming feature ships — no live item type depends on them today.)

## Terminology quick reference

- **RRL** = Review of Related Literature (the academic lit-review deliverable, distinct from any
  in-app "reference lesson").
- **Mastery estimate** = the knowledge-tracing model's per-domain probability estimate, not a raw
  score.
- **Readiness estimate** = Mock Exam's post-attempt estimate against TOPCIT's 5-level competency
  scale — always phrased as an estimate from this app's own item bank, never a guaranteed real-exam
  outcome.
- **Content bank** = the authored (not sourced) practice item repository.
- **Two-tier adaptive routing** = domain-level (Zen only — which of the 4 TOPCIT subjects M1–M4,
  weighted by mastery gap), then item-level (topic weighted by the same gap, then recency —
  `Question.difficulty` was dropped from the schema 2026-10-31, so there's no stored difficulty
  rating to target anymore). The old Technology vs. Business/Strategy axis above domain is
  removed — `domain` means M1–M4 only (see Terminology in `CLAUDE.md`).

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
