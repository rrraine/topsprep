# TOPSPREP — Deployment & Environments

Companion to `ARCHITECTURE.md` (system/module design) and `CONVENTIONS.md` §4 (security
conventions, which several settings below depend on). This doc is the source of truth for
_where things run_ and _what config differs per environment_.

## 1. Environments

**Two environments only: `dev` and `prod`. No staging.** Given the team size (5) and capstone
timeline, a staging tier would add a third set of infra/secrets to maintain without a
corresponding benefit — `dev` already exists for integration testing before anything reaches
real users, and `prod` is the pilot-facing environment the comparative study and usability
evaluation actually run against. If a future need justifies staging (e.g., testing a risky
migration before it touches pilot data), reconsider then rather than provisioning for it now.

|                       | `dev`                                                    | `prod`                                                               |
| --------------------- | -------------------------------------------------------- | -------------------------------------------------------------------- |
| Purpose               | Integration testing, demoing in-progress work, PR review | The actual pilot — real students, real comparative-study data        |
| Uptime bar            | Best-effort; cold starts/downtime acceptable             | Must meet the SRS's 99% uptime target during the active pilot window |
| Data                  | Disposable — safe to wipe/reseed                         | Real pilot data — treat as the system of record for the evaluation   |
| Judge0/draw.io timing | No fidelity guarantee needed                             | Must not compromise Mock Exam timing (no cold starts)                |
| Secrets               | Separate from prod, lower stakes if leaked               | Never shared with dev; rotated if ever exposed                       |

## 2. Scale targets

- **Minimum: 100 registered users. Maximum: 1,000 registered users** (per SRS non-functional
  requirements — 600+ item content bank, single-instance deployment, no infra changes required
  within this range).
- Every sizing decision below is made against the **1,000-user ceiling**, not the 100-user floor
  — better to slightly over-provision a free tier than to hit a wall mid-pilot.
- This range is small enough that "free tier" isn't a compromise for most of the stack (see §3)
  — the one place worth watching as usage climbs toward 1,000 is Postgres storage (§3, Neon row).

## 3. Hosting — Option A: Free combo (first choice)

Recommended for both `dev` and `prod`. Total cost: **$0/month** at this scale.

| Component                 | Service                                                                                                                                        | Why this one                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Student PWA + Admin Panel | **Vercel Hobby** (free)                                                                                                                        | Native Next.js support, per-PR preview deployments double as ad-hoc dev environments. Tied to one team member's personal account — see §6 for the collaboration workaround. Non-commercial use only, which a capstone pilot qualifies as.                                                                          |
| Backend (NestJS) + Judge0 | **Oracle Cloud Always Free** — one ARM Ampere A1 VM (2 OCPU / 12GB RAM), Docker Compose running both the NestJS backend and self-hosted Judge0 | The one component that genuinely needs an always-on VM, not a PaaS that sleeps on inactivity — PaaS free tiers (Render, etc.) spin down after 15 min idle, which would cold-start mid-Mock-Exam and violate exam-fidelity requirements. A real VM avoids that entirely, for free.                                  |
| PostgreSQL                | **Neon** (free tier: 100 CU-hours/month, 0.5GB storage, scale-to-zero)                                                                         | Purpose-built serverless Postgres, works cleanly with Prisma. **Watch item:** 0.5GB may get tight as the content bank approaches 600+ items and response history grows toward 1,000 users — if storage approaches the cap, upgrade to Neon's paid tier (usage-based, no big jump) rather than migrating providers. |
| Redis                     | **Upstash** (free tier)                                                                                                                        | Serverless, HTTP-based, sized correctly for JWT revocation + rate limiting — the only two things Redis does here.                                                                                                                                                                                                  |
| Diagramming               | **draw.io / diagrams.net public embed**                                                                                                        | No hosting decision — stays a public iframe embed, $0 either way.                                                                                                                                                                                                                                                  |

`dev` and `prod` each get their **own** Neon project, Upstash database, and Vercel deployment
target (see §5) — never share a database or Redis instance between them. The Oracle VM can host
both environments' backend+Judge0 as separate Docker Compose stacks on different ports/subdomains
if the team wants `dev` always-on too; otherwise `dev`'s backend can run on a free Render web
service instead (cold starts are acceptable there — see §1's uptime-bar row).

> **⚠️ Correction (2026-10-01): Judge0 cannot run on the ARM VM above.** The `judge0/judge0`
> image is published for **amd64 only**, so Oracle's Ampere A1 shape can host the NestJS backend
> but not Judge0, and Oracle's free x86 shape (1 GB RAM) is too small for it. The backend+Judge0
> VM must be **x86_64 Ubuntu 22.04** (cgroup v1) — e.g. a ~$6–12/mo VPS, AWS `t3.small`, or
> student-credit Azure/DigitalOcean. Step-by-step setup:
> `docs/instructions/PRODUCTION-DEPLOYMENT.md` (**🧪 trial — not yet verified on AWS**).

**Known friction points, so nobody's surprised mid-setup:**

- Oracle's free-tier signup/approval process has a reputation for being flaky and
  region-dependent — budget setup time well before a demo deadline, not the week of.
- Oracle requires a credit card for identity verification (you won't be charged within free
  limits, but the card is mandatory to sign up).
- Vercel Hobby is one personal account, not a team workspace — see §6.

## 4. Hosting — Option B: AWS (second choice)

Use this only if the team has a specific reason to prefer AWS (existing credits, a course
requirement, etc.) — it costs real money at this scale where Option A doesn't.

| Component           | Service                                                                                  | Est. cost                |
| ------------------- | ---------------------------------------------------------------------------------------- | ------------------------ |
| Backend (NestJS)    | EC2 `t3.micro`                                                                           | ~$7.59/mo                |
| Judge0              | EC2 `t3.medium` (needs more headroom than the backend for compiling/running submissions) | ~$30.37/mo               |
| PostgreSQL          | RDS `db.t3.micro`, single-AZ, 20GB                                                       | ~$13–15/mo               |
| Redis               | ElastiCache `cache.t3.micro`                                                             | ~$12/mo                  |
| Frontends           | S3 + CloudFront (or Amplify Hosting)                                                     | ~$0–5/mo at this traffic |
| **Total (all-AWS)** |                                                                                          | **~$65–70/month**        |

**Cheaper hybrid**, if the only reason to touch AWS is Judge0 specifically: run just Judge0 on an
EC2 `t3.micro`–`t3.small` (~$8–15/mo) and keep everything else on Option A's free services. New
AWS accounts get a $100–200 signup credit, not a full free year — budget for the above once it's
spent, not indefinitely.

## 5. Per-environment configuration

Naming convention: `topsprep-dev` / `topsprep-prod` for every provisioned resource (Neon project,
Upstash database, Vercel project/branch, Oracle VM hostname or Docker Compose project name) —
keeps `dev` and `prod` unambiguous at a glance across every dashboard the team touches.

### Environment variables

| Variable                                   | `dev`                                                               | `prod`                                                     | Notes                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                 | `development`                                                       | `production`                                               | Drives NestJS/Next.js framework behavior directly                                                                |
| `DATABASE_URL`                             | `topsprep-dev` Neon **pooled** connection string                    | `topsprep-prod` Neon **pooled** connection string          | Runtime app connection (`PrismaService`'s driver adapter). Never point `dev` at prod data, or vice versa         |
| `DIRECT_URL`                               | `topsprep-dev` Neon **unpooled/direct** connection string           | `topsprep-prod` Neon **unpooled/direct** connection string | Used only by Prisma Migrate (`packages/db/prisma.config.ts`) — migrations need a direct connection, not pooled   |
| `REDIS_URL`                                | `topsprep-dev` Upstash                                              | `topsprep-prod` Upstash                                    |                                                                                                                  |
| `JUDGE0_BASE_URL`                          | Shared Oracle VM instance, or a second dev stack — team's call (§3) | Oracle VM instance                                         |                                                                                                                  |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Dev-only value                                                      | Prod-only value, **never** reused from dev                 | Rotate immediately if either ever leaks                                                                          |
| `COOKIE_SECURE`                            | `false` (allowed over `http://localhost`)                           | `true` (required — see `CONVENTIONS.md` §4)                | The refresh-token cookie's `Secure` flag can't be `true` on plain HTTP, which local dev usually is               |
| `COOKIE_DOMAIN`                            | `localhost` or dev subdomain                                        | prod domain                                                |                                                                                                                  |
| `CORS_ALLOWED_ORIGINS`                     | Dev Vercel URL(s) + `localhost:3000`/`3001`                         | Prod Vercel URL(s) only                                    | Locked per `CONVENTIONS.md` §4 — never wildcarded in either environment                                          |
| `AI_API_KEY`                               | Separate key from prod, ideally with a spend cap                    | Prod key                                                   | Keeps runaway dev/test usage off the prod bill                                                                   |
| `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET`       | Dev OAuth app (separate redirect URIs)                              | Prod OAuth app                                             | Google requires registered redirect URIs per app; can't share one client between `localhost` and the prod domain |

Every variable above belongs in `.env.example` with a one-line comment (per `CONVENTIONS.md` §5
PR checklist) — never committed with real values for either environment.

### Local development

Team members run the full stack locally via Docker Compose for day-to-day work (Postgres, Redis,
and optionally a local Judge0 container), pointing the backend at `dev` resources only when
testing something that specifically needs the shared dev DB/Judge0 (e.g., verifying a migration
against realistic seeded data). This keeps local iteration fast and avoids every teammate hitting
shared free-tier quotas (Neon's 100 CU-hours/month, Upstash's request cap) just from normal dev
work.

Postgres locally runs via `infra/docker-compose.yml` (currently pinned to `postgres:17-alpine`).
**Keep this pinned to whatever major version the Neon `topsprep-dev`/`topsprep-prod` projects
actually provision** — confirm at project-creation time and update the compose file if it
differs, so a migration that behaves one way locally doesn't behave differently against Neon.

## 6. Open items for the team to decide

- Whether `dev`'s backend runs always-on (second Docker Compose stack on the same Oracle VM) or
  on a free PaaS tier that sleeps (simpler, but cold starts during team testing) — §3.
- Whether `dev` and `prod` share one Judge0 instance or get separate ones — §3. Sharing is
  simpler and free; separating avoids any chance of dev testing interfering with a live Mock Exam
  submission queue, at the cost of a second self-hosted instance to maintain.
- Vercel team collaboration: Hobby is single-account. Either designate one member's account as
  the deploy target (everyone else contributes via GitHub, a common student-team pattern) or
  upgrade to Pro ($20/seat/month) if the team wants native multi-collaborator access — not
  required for Option A to otherwise stay free.
- CI/CD trigger mapping (what auto-deploys to `dev` on merge vs. what's a manual promote to
  `prod`) — not yet defined anywhere; natural next addition to `CONVENTIONS.md` §4 (Git workflow)
  once decided.
