# TOPSPREP — Architecture Overview

Source of truth: `PREPCIT-SRS.md` §2.1 (Product perspective) and §3.1.2 (Software interfaces),
refined by the team's Docker Compose / module diagram (2026-08-24). If the SRS and the diagram
ever disagree on scope or NFRs, the SRS wins; the diagram is the authoritative source for module
boundaries and internal service shape, since it's more granular than the SRS's "shared service
layer" language.

## 1. System at a glance

TOPSPREP is a client-server web system with **two client surfaces**, **two API modules**, and
**seven shared-services modules**, all sharing one PostgreSQL database. It's a modular monolith
(single deployable backend) split into two Docker Compose groups — Client Apps and Shared
Services — not a distributed/microservices system. Team size (5) and the capstone timeline are
the explicit reasons for that choice.

```mermaid
flowchart TB
    subgraph Clients["Docker Compose — Client Apps"]
        S["Student PWA<br/>Next.js, IndexedDB, TanStack Query,<br/>Zustand, Recharts, React Flow,<br/>Monaco Editor, draw.io"]
        A["Admin Panel<br/>Next.js, TanStack Query, Zustand"]
    end

    subgraph API["API layer (NestJS)"]
        SM[Student API]
        AM[Admin API]
    end

    subgraph Shared["Docker Compose — Shared Services"]
        direction TB
        AUTH["Auth<br/>Passport.js, bcrypt"]
        CB["Content Bank<br/>Prisma"]
        PS["Progress Sync<br/>Prisma"]
        RM["Roadmap<br/>Prisma"]
        AIG["AI Gateway<br/>Claude API client"]
        EX["Execution Service<br/>Judge0 client"]
        RQ["Review Queue<br/>Prisma"]
    end

    DB[(PostgreSQL<br/>via Prisma ORM)]
    RD[(Redis)]
    GO[Google OAuth 2.0]
    AIP[AI Provider API<br/>Claude, Anthropic]
    J0[Judge0<br/>Docker, self-hosted]

    S -- HTTPS/REST --> SM
    A -- HTTPS/REST --> AM

    SM --> AUTH & CB & PS & RM & EX
    AM --> AUTH & CB & RM & AIG & RQ

    AUTH -- "Reads/Writes Users" --> DB
    AUTH -- "Sessions, Rate Limit" --> RD
    AUTH -. "OAuth Sign-in" .-> GO
    CB -- "Reads/Writes Items" --> DB
    PS -- "Writes Responses, Mastery" --> DB
    RM -- "Reads/Writes Roadmap" --> DB
    RQ -- "Reads/Writes Review Status" --> DB
    AIG -. "Explanations, Reports" .-> AIP
    EX -. "Code Execution" .-> J0

    classDef ext fill:#f5f5f5,stroke:#999;
    class GO,AIP,J0 ext;
```

_Internal service-to-service communication occurs within the Shared Services group; only Student
API and Admin API are reachable from outside it._

## 2. Clients

### Student PWA (Next.js)

- Stack: Next.js, IndexedDB (offline storage), TanStack Query (data fetching/caching), Zustand
  (client state), Recharts (Study Profile Radar), React Flow (Knowledge Map's node graph),
  Monaco Editor (coding items), draw.io (diagramming items).
- Owns: Diagnostic Assessment, Study Roadmap view, three review modes (Study Area, Zen Mode,
  Mock Exam), Knowledge Map, Study Profile Radar, Practical Task Practice Module UI, Session
  History Log.
- Offline behavior: MCQ/short-answer content and progress data are cached/persisted locally
  (IndexedDB + service worker) so review can continue without connectivity. Coding and
  diagramming practice **require** a live connection (Judge0 + draw.io are server/iframe
  dependent).

### Admin Panel (Next.js)

- Stack: Next.js, TanStack Query, Zustand.
- Separate client, **same backend and database** as the Student app — not an independent
  deployment.
- Owns: content bank CRUD across all item types, AI-assisted item generation workflow with a
  human review/approve/reject queue, student account management, aggregate usage/pilot analytics.

Both clients communicate with the backend only over HTTPS/REST.

## 3. API layer

- **Student API** — endpoints consumed only by the Student client. Talks internally to Auth,
  Content Bank, Progress Sync, Roadmap, and Execution Service.
- **Admin API** — endpoints consumed only by the Admin client. Talks internally to Auth, Content
  Bank, Roadmap, AI Gateway, and Review Queue.

Both are NestJS; the backend is the **sole JWT issuer** and stays **stateless** — session state
lives in the JWT itself plus Redis, never in server memory — so multiple backend instances can
sit behind a load balancer without session-affinity requirements.

## 4. Shared Services modules

| Module                | Owns                                                                           | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**              | `users` table                                                                  | Login/identity: email+password (Passport local + bcrypt) and Google OAuth; issues/verifies JWTs; checks role (student/admin) on protected routes; rate-limits login attempts via Redis.                                                                                                                                                                                                                                                                                                                              |
| **Content Bank**      | `items` table (JSONB for heterogeneous item types: MCQ, coding, diagram, etc.) | Fetches items to serve during Study Area/Zen Mode/Mock Exam; stores items an admin authors; tags items by topic/competency level.                                                                                                                                                                                                                                                                                                                                                                                    |
| **Progress Sync**     | Response history, mastery estimates                                            | Highest-traffic module. Records every submitted answer; recomputes BKT mastery after each response. Owns the offline dual-copy reconciliation: when a client reconnects and pushes queued responses, Progress Sync recomputes mastery from the **full response log as canonical**, never trusting a client-calculated number. Also owns real-time adaptive item-selection/routing (Zen Mode difficulty/topic-mix, two-tier domain+item routing) — the module implementing the capstone's core research contribution. |
| **Roadmap**           | Roadmap state                                                                  | Generates/re-ranks each student's Study Roadmap from current mastery data (sourced from Progress Sync). Calls AI Gateway when it needs the AI to generate/update a roadmap.                                                                                                                                                                                                                                                                                                                                          |
| **Execution Service** | _(no DB/AI access — pure proxy)_                                               | Runs submitted code against a coding item's test cases via Judge0; returns pass/fail per test case. Called from Student API on coding-item submission.                                                                                                                                                                                                                                                                                                                                                               |
| **Review Queue**      | Review/approval status                                                         | Admin-only. Holds admin- or AI-created/edited items in a pending state until a second admin approves before they go live in Content Bank.                                                                                                                                                                                                                                                                                                                                                                            |
| **AI Gateway**        | _(no DB — pure external-API client)_                                           | Single choke point for all outbound calls to the external AI API: item explanations, AI-drafted items, Mock Exam performance reports, and roadmap generation/update requests from Roadmap. Natural home for the "explanations cached per item after first generation" NFR.                                                                                                                                                                                                                                           |

> **Decided:** the real-time adaptive item-selection/routing logic behind Zen Mode's
> difficulty/topic-mix adjustment and the two-tier domain+item routing lives inside
> **Progress Sync**, scaffolded as the `progress-sync/` module (`apps/api/src/progress-sync/`,
> see `docs/CONVENTIONS.md` §1). It is not split out into Student API: Progress Sync already
> owns mastery recomputation, so the same module immediately selects the next item(s) after
> each recompute rather than handing that decision back to Student API. Student API's role is
> the HTTP-facing request/response only, delegating to Progress Sync's routing method through
> its exported service — the same module-boundary pattern as every other Shared Services call.

## 5. Data layer

- **PostgreSQL** (via Prisma ORM) — system of record: users, roles, content bank items, response
  history, mastery estimates, roadmap state, Mock Exam attempts/reports, review-queue status.
- **Redis** — ephemeral only: JWT revocation lists, rate limiting counters, session state. Not a
  source of truth for anything durable.

## 6. External / self-hosted services

| Service                                 | Role                                                                                                | Notes                                                                                                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Judge0** (self-hosted, Docker)        | Sandboxed code execution for coding items                                                           | Reached only through Execution Service, never directly by the client. Submissions queue rather than reject; surface an explicit "queued" state past a 10s wait.                                            |
| **draw.io / diagrams.net**              | Diagram construction UI                                                                             | Embedded client-side in the Student app. Self-assessed against a reference diagram — no automated grading, so there's no backend "grade this diagram" call and no dedicated Shared Services module for it. |
| **AI Provider API** (Claude, Anthropic) | Item explanations, AI-drafted content-bank items, Mock Exam performance reports, roadmap generation | Reached only through AI Gateway. Called async, non-blocking.                                                                                                                                               |
| **Google OAuth 2.0** (optional)         | Alternate sign-in                                                                                   | Authorization-code flow via Auth; backend remains the sole issuer of app JWTs. OAuth sign-ups default to Student role only.                                                                                |

## 7. Data flow — a practice session, end to end

1. Student opens Study Area/Zen Mode/Mock Exam → Student API.
2. Student API resolves the next item(s) — reading mastery state from Progress Sync and fetching
   the item from Content Bank (exact split TBD, see the open routing question in §4).
3. Student answers MCQ/short-answer items directly, or submits code (Student API → Execution
   Service → Judge0) / a diagram (client-side draw.io only) for practical-task items.
4. Responses are submitted back to Student API → Progress Sync writes the response and
   recomputes mastery.
5. Updated mastery estimates flow into: Knowledge Map (immediate), Study Profile Radar (on next
   view), Study Roadmap (re-ranked via Roadmap module).
6. For Mock Exam specifically: no feedback is shown during the attempt — Execution Service's
   pass/fail result must be suppressed by Student API until after submission. After submission,
   Roadmap/Student API calls AI Gateway to generate a performance report (per-domain breakdown +
   readiness estimate), which also feeds roadmap re-ranking like a normal session.

## 8. Data flow — AI-assisted item authoring (Admin side)

1. Admin requests item drafts for a specified syllabus competency via Admin Panel → Admin API.
2. Admin API calls AI Gateway to draft candidate item(s).
3. Drafts land in **Review Queue** in a pending state — never published automatically.
4. A second admin reviews, edits if needed, and approves via Review Queue → item is written to
   Content Bank and becomes eligible for delivery to students.

> **Open question:** Content Bank owns `items` and Review Queue owns review/approval status.
> Confirm whether this is one `items` table with a status column both modules touch, or two
> separate tables — worth stating explicitly wherever this ends up in the SRS/ERD so it doesn't
> read as two services owning overlapping data.

## 9. Deployment shape

- Single-instance-capable deployment sized for ~1,000 users and a 600+ item content bank without
  infrastructure changes (per SRS non-functional requirements).
- Stateless backend design supports horizontal scaling behind a load balancer later without
  redesign, but that is **not** required for the MVP/pilot.
- Hosting split discussed but not yet finalized: Vercel for both Next.js clients, a
  persistent-process host (e.g. Railway) for the NestJS backend + Postgres/Redis addons, and a
  standalone VPS (e.g. DigitalOcean droplet) for self-hosted Judge0, since Judge0 requires
  privileged Docker that serverless platforms don't support.
