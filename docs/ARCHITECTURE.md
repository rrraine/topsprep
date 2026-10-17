# TOPSPREP — Architecture Overview

Source of truth: `PREPCIT-SRS.md` §2.1 (Product perspective) and §3.1.2 (Software interfaces),
refined by the team's Docker Compose / module diagram (2026-08-24, corrected 2026-08-28 to fix
the Auth routing issue below). If the SRS and the diagram ever disagree on scope or NFRs, the SRS
wins; the diagram is the authoritative source for module boundaries and internal service shape,
since it's more granular than the SRS's "shared service layer" language.

> **Change note (2026-08-28):** the previous revision of this diagram modeled Auth as reachable
> only _internally_, through Student API / Admin API. That was flagged as a bug: it would have
> made `POST /auth/login` unreachable from outside without nesting it under `/student` or
> `/admin`, which contradicts the reason Auth was pulled out in the first place — a user isn't
> Student or Admin yet at the point of login. Auth is now modeled as **both** a public API module
> (its own external routes) **and** a shared internal service (JWT verification used as a guard
> by Student API and Admin API on protected routes). Those are two different responsibilities of
> the same module, not a contradiction — see §3 and §4.

## 1. System at a glance

TOPSPREP is a client-server web system with **two client surfaces**, **three public API
modules** (Auth, Student, Admin), and **six internal-only shared-services modules**, all sharing
one PostgreSQL database. It's a modular monolith (single deployable backend) split into two
Docker Compose groups — Client Apps and Shared Services — not a distributed/microservices system.
Team size (5) and the capstone timeline are the explicit reasons for that choice.

```mermaid
flowchart TB
    subgraph Clients["Docker Compose — Client Apps"]
        S["Student PWA<br/>Next.js, IndexedDB, TanStack Query,<br/>Zustand, Recharts, React Flow,<br/>Monaco Editor, draw.io"]
        A["Admin Panel<br/>Next.js, TanStack Query, Zustand"]
    end

    subgraph API["API layer (NestJS) — publicly reachable"]
        AUTHC[Auth API]
        SM[Student API]
        AM[Admin API]
    end

    subgraph Shared["Docker Compose — Shared Services — internal only"]
        direction TB
        AUTH["Auth service<br/>Passport.js, bcrypt<br/>(JWT verification / guards)"]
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

    S -- "HTTPS/REST<br/>(login, register, refresh)" --> AUTHC
    A -- "HTTPS/REST<br/>(login, register, refresh)" --> AUTHC
    S -- HTTPS/REST --> SM
    A -- HTTPS/REST --> AM

    AUTHC --> AUTH
    SM -- "verify JWT / role guard" --> AUTH
    AM -- "verify JWT / role guard" --> AUTH
    SM --> CB & PS & RM & EX
    AM --> CB & RM & AIG & RQ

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

_Auth, Student API, and Admin API are the only three modules reachable from outside the backend.
Everything in the Shared Services group — including the Auth **service** (as opposed to its
public controller) — is internal-only, called module-to-module, never directly by a client._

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

## 3. API layer (public)

Three modules are reachable from outside the backend — not two:

- **Auth API** — `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/google`,
  `/auth/forgot-password`, `/auth/reset-password`. Public,
  unauthenticated by design (you can't require a JWT to obtain a JWT). Owned by neither Student
  nor Admin, since role isn't known yet at login. Delegates to the Auth **service** internally for
  the actual credential check / token issuance — see §4 and §9 (Security requirements).
- **Student API** — endpoints consumed only by the Student client. Talks internally to Auth
  (JWT verification only, not login), Content Bank, Progress Sync, Roadmap, and Execution
  Service.
- **Admin API** — endpoints consumed only by the Admin client. Talks internally to Auth (JWT
  verification only), Content Bank, Roadmap, AI Gateway, and Review Queue.

All three are NestJS controllers; the backend is the **sole JWT issuer** and stays **stateless**
— session state lives in the JWT itself plus Redis, never in server memory — so multiple backend
instances can sit behind a load balancer without session-affinity requirements.

**Auth's public/internal split, as a pattern:** Auth API (public controller) and the Auth service
(internal, used as a guard) are two faces of one module, not two modules. If a future module ever
needs the same shape — a public entry point plus shared internal logic other modules depend on —
follow this same pattern rather than inventing a new one.

## 4. Shared Services modules (internal only)

| Module                | Owns                                                                           | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**              | `users` table                                                                  | Login/identity: email+password (Passport local + bcrypt) and Google OAuth; issues/verifies JWTs; checks role (student/admin) on protected routes; rate-limits login attempts via Redis. Its login/register/refresh logic is fronted by the public **Auth API** controller (§3); its JWT-verification logic is also called internally by Student API and Admin API as a route guard. See §9 for the security requirements this module must satisfy.                                                                   |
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
| **Google OAuth 2.0** (optional)         | Alternate sign-in                                                                                   | Authorization-code flow via Auth API; backend remains the sole issuer of app JWTs. OAuth sign-ups default to Student role only.                                                                            |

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

> **Decided:** separate tables, not one shared `items` table with a status column. Review Queue
> owns `item_drafts` (AI-generated/unapproved items); Content Bank owns `practice_items`
> (approved items only, safe to serve to students). Approval promotes a row from one table to the
> other, so a draft is structurally incapable of reaching a student rather than merely excluded by
> query discipline. Full schema: `docs/DATA-MODEL.md` (D1).

## 9. Security requirements (Auth API / Auth service)

Making Auth publicly reachable (§3) doesn't change the trust boundary — Student/Admin API still
verify every protected route through Auth's guard logic exactly as before. But a public
`/auth/*` surface has its own attack surface that isn't yet nailed down anywhere in the SRS or
this doc. Decide these explicitly before implementation, not during it:

- **Rate limiting granularity.** "Rate-limits login attempts via Redis" (§4) must specify both
  **per-IP** and **per-account** limits with backoff, not a flat cap on one dimension alone —
  per-IP-only is defeated by credential stuffing across many IPs; per-account-only is defeated by
  spraying many accounts from one IP.
- **Refresh-token storage.** Store the refresh token in an `httpOnly`, `Secure`,
  `SameSite=Strict` cookie, not client-readable storage (`localStorage`/IndexedDB) — the latter
  is stealable via any XSS. Keep the short-lived access token in memory only. This matters more
  than usual here because the Student PWA already does heavy local caching for offline support;
  don't let that pattern bleed into how the refresh token is stored.
- **Refresh-token rotation.** Each refresh should issue a new refresh token and invalidate the
  previous one (single-use), so a leaked token has a bounded window rather than indefinite reuse.
- **Registration abuse.** `/auth/register` being public makes it a target for automated account
  creation. Require email verification before an account is fully active, and consider a
  bot-check (e.g., CAPTCHA) on the endpoint given it's unauthenticated by design.
- **Password reset flow.** Built (2026-09-15): `POST /auth/forgot-password` (email in, always the
  same generic response, per-IP + per-account throttled via `AccountLoginThrottleGuard`) mints a
  single-use, 30-minute (`PASSWORD_RESET_TOKEN_TTL_MINUTES`) token via `PasswordResetService` —
  Redis-only (`setWithTtl`/`takeOnce`, same shape as the Google OAuth exchange code), never a
  Prisma row — and emails a reset link through the new `mail/` module (Resend, the sole choke
  point to that external API, mirroring `ai-gateway/`/`execution/`). Requesting a new link
  invalidates any earlier unused one. `POST /auth/reset-password` (token + new password in,
  per-IP throttled) consumes the token, rehashes the password, and revokes every existing session
  — same as `changePassword`. Flow is reset → login, not reset → auto sign-in: no session is
  issued on success. The emailed link is role-aware: `${ADMIN_FRONTEND_URL}/reset-password` for
  an ADMIN account, `${FRONTEND_URL}/reset-password` for everyone else. Both apps serve
  `/forgot-password` and `/reset-password`. Their route guards never redirect away from these
  pages, even with a session cookie, and the reset page strips the token from the address bar and
  sends no Referer.
- **CORS.** Lock the Auth API's CORS policy to the known client origins (Student PWA, Admin
  Panel) — a public auth endpoint with an open CORS policy is an easy target.

## 10. Deployment shape

See `docs/DEPLOYMENT.md` for the full breakdown: environments (`dev`/`prod`, no staging), scale
targets (100–1,000 users), the free-hosting-first combo, AWS as the second option, and
per-environment configuration. Summary: single-instance-capable deployment sized for ~1,000 users
and a 600+ item content bank without infrastructure changes (per SRS non-functional
requirements); stateless backend design supports horizontal scaling behind a load balancer later
without redesign, but that is **not** required for the MVP/pilot.
