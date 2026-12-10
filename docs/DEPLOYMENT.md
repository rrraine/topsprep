# Pebble — Deployment & Environments

Companion to `ARCHITECTURE.md` (system/module design) and `CONVENTIONS.md` §4 (security
conventions, which several settings below depend on). This doc is the source of truth for
_where things run_ and _what config differs per environment_. Pebble was called TOPSPREP before
— resource names (`topsprep-prod`, `~/topsprep`, …) still use the old name.

## 1. Environments

**Two environments only: `dev` and `prod`. No staging.** Given the team size (5) and capstone
timeline, a staging tier would add a third set of infra/secrets to maintain without a
corresponding benefit — `dev` already exists for integration testing before anything reaches
real users, and `prod` is the pilot-facing environment the comparative study and usability
evaluation actually run against.

|                       | `dev`                                                    | `prod`                                                               |
| --------------------- | -------------------------------------------------------- | -------------------------------------------------------------------- |
| Branch                | `development`                                            | `main`                                                               |
| Student app           | `https://dev.pebble.lorraine.dev`                        | `https://pebble.lorraine.dev`                                        |
| Admin app             | `https://admin.dev.pebble.lorraine.dev`                  | `https://admin.pebble.lorraine.dev`                                  |
| API                   | `https://api.dev.pebble.lorraine.dev`                    | `https://api.pebble.lorraine.dev`                                    |
| Purpose               | Integration testing, demoing in-progress work, PR review | The actual pilot — real students, real comparative-study data        |
| Uptime bar            | Best-effort                                              | Must meet the SRS's 99% uptime target during the active pilot window |
| Data                  | Disposable — safe to wipe/reseed                         | Real pilot data — treat as the system of record for the evaluation   |
| Judge0/draw.io timing | No fidelity guarantee needed                             | Must not compromise Mock Exam timing (no cold starts)                |
| Secrets               | Separate from prod, lower stakes if leaked               | Never shared with dev; rotated if ever exposed                       |

## 2. Scale targets

- **Minimum: 100 registered users. Maximum: 1,000 registered users** (per SRS non-functional
  requirements — 600+ item content bank, single-instance deployment, no infra changes required
  within this range).
- Every sizing decision below is made against the **1,000-user ceiling**, not the 100-user floor.
- The places worth watching as usage climbs: Postgres storage on Neon's free tier (§3) and memory
  on the single VM, which also runs Judge0 (§3).

## 3. Hosting (what runs today)

| Component                         | Service                                                                                                                    | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend (NestJS) + Judge0 + Redis | **AWS EC2**, one Ubuntu 22.04 x86_64 VM (**2 vCPU, 2 GB RAM** + 2 GB swap) in `ap-southeast-1` (Singapore), Docker Compose | Paid by **AWS free credits, expected to last until about April 2027** (see §7). An always-on VM, not a PaaS that sleeps — a cold start mid-Mock-Exam would break exam timing. Set up with `infra/scripts/setup-vm.sh` (Docker, firewall, cgroup v1, swap).                                                                                                                                                                                                                                                                                                                                                                     |
| HTTPS / reverse proxy             | **Caddy** (container on the same VM)                                                                                       | The only container with published ports (80/443). Gets and renews Let's Encrypt certificates for both API domains automatically. `infra/Caddyfile`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| PostgreSQL                        | **Neon** (`topsprep-prod` for prod; dev has its own separate database)                                                     | Pooled connection for the API, direct connection for migrations. **Watch item:** free-tier storage (0.5 GB) may get tight as response history grows toward 1,000 users — upgrade Neon's plan rather than migrate providers.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Redis                             | **Bundled `redis:7-alpine` container** on the VM (one for prod, one for dev)                                               | Only holds ephemeral data (JWT revocation, rate limits, short caches), so running it next to the API is simpler than Upstash. Upstash still works: set `REDIS_URL` in the env file.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Judge0                            | **Self-hosted `judge0/judge0:1.13.1`** (server, workers, own Postgres + Redis) on the VM                                   | Reached only by the API over the private Docker network — never published to the internet. **Shared by dev and prod.** Needs an amd64 host booted with cgroup v1.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Student app + Admin app           | **Vercel Hobby** — four projects: student/admin × prod/dev (`pebble-student-dev`, …)                                       | Deployed through the Vercel CLI from GitHub Actions (§4), not Vercel's Git integration: Hobby refuses Git deploys of a private repo when the commit author isn't the account owner.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Diagramming                       | **draw.io / diagrams.net public embed**                                                                                    | No hosting needed — loads in the student's browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Content Bank images               | **Backblaze B2** (S3-compatible), reached only through `storage/`                                                          | Chosen over Cloudflare R2 — both require a card on file to enable a _Public_ bucket, so this one is kept **Private**. Both directions go through the API rather than a direct browser-to-B2 URL: uploads are multipart `POST /admin/content-bank/images`, forwarded to B2 server-side (B2's dashboard CORS presets only cover downloads, not uploads — a custom rule needs Backblaze's CLI, so a presigned direct-to-B2 PUT wasn't worth the extra tooling); reads are proxied via `GET /api/v1/images/content-bank/:filename` (a Private bucket has no public URL of its own). Separate buckets/credentials for dev and prod. |
| AI                                | **Groq** (first choice) + **Google Gemini API** (backup)                                                                   | Called only through `ai-gateway/`, tried in `AI_PROVIDER_ORDER`; a provider with no key is skipped. Use separate keys per environment, ideally with a spend cap.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Email                             | **Resend**                                                                                                                 | Password-reset emails, called only through `mail/`. Needs a verified sending domain in production.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

**How dev shares the VM:** the dev backend lives in a separate checkout (`~/topsprep-dev`, branch
`development`) next to prod's (`~/topsprep`, branch `main`). Its compose project
(`infra/docker-compose.dev.yml`) joins prod's Docker network so prod's Caddy can proxy
`api.dev.pebble.lorraine.dev` to it and so it can reach the shared Judge0. The dev API is capped at
512 MB of memory so a runaway dev build can't starve production.

**Known friction points:**

- The `judge0/judge0` image is amd64-only and needs cgroup v1 — ARM instances (e.g. Graviton) won't
  work. `setup-vm.sh` refuses to run on the wrong architecture and switches the kernel to cgroup v1.
- Against a local Judge0 on Docker Desktop / WSL2 every case comes back `internal-error` (cgroup
  v2). Test code execution against the VM's Judge0 instead (`docs/instructions/CODE-EXECUTION-JUDGE0.md`).
- Our VM has only 2 GB RAM, and prod + dev + Judge0 all share it. Compile spikes can run out of
  memory, so `setup-vm.sh` adds 2 GB of swap (it does this on any VM under 4 GB RAM). If memory
  gets tight during the pilot, move up an instance size before splitting services.

## 4. Deploy pipeline (CI/CD)

`.github/workflows/deploy.yml` runs after every **green CI run on a push** to `main` (→ prod) or
`development` (→ dev), or by hand from the Actions tab ("Run workflow"). Any other branch never
deploys. Two jobs run in parallel:

- **`api`** — opens SSH (port 22) on the EC2 security group for the GitHub runner's IP only, SSHes
  in, runs `git pull --ff-only` and `bash infra/scripts/deploy.sh <prod|dev>`, then closes port 22
  again (even if the deploy failed). `deploy.sh` rebuilds the images, **applies Prisma migrations**
  (`migrate` service → `migrate:deploy`), restarts the stack, prunes old images, and waits up to
  150 s for `/health` to answer.
- **`web`** — for each app (student, admin): `vercel pull`, builds the app's workspace packages
  with Turborepo, `vercel build --prod`, checks no `[SENSITIVE]` env placeholder leaked into the
  bundle, then `vercel deploy --prebuilt --prod`. Public URLs (`NEXT_PUBLIC_API_URL`, app URLs)
  are set per environment in the workflow, not in Vercel.

Repo secrets used: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SG_ID`, `EC2_HOST`,
`EC2_SSH_KEY`, `VERCEL_ORG_ID`, `VERCEL_STUDENT_TOKEN`, `VERCEL_ADMIN_TOKEN`, and the four
`VERCEL_*_PROJECT_ID`s. Because deploys go through these tokens, anyone who can merge can ship —
no shared Vercel login needed.

To deploy by hand on the VM (same thing the workflow runs):

```bash
cd ~/topsprep && git pull --ff-only && bash infra/scripts/deploy.sh          # prod
cd ~/topsprep-dev && git pull --ff-only && bash infra/scripts/deploy.sh dev  # dev
```

## 5. Per-environment configuration

Backend secrets live on the VM in `infra/.env.prod` / `infra/.env.dev` (gitignored, `chmod 600`;
template: `infra/.env.prod.example`). Local development uses the root `.env` (template:
`.env.example`). Compose fixes `NODE_ENV=production`, `PORT=3333`, `TRUST_PROXY_HOPS=1`, and
`JUDGE0_BASE_URL=http://judge0-server:2358` for both VM stacks — don't set them in the env files.

| Variable                                                              | `dev`                                                | `prod`                                           | Notes                                                                                                            |
| --------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `API_DOMAIN`                                                          | —                                                    | `api.pebble.lorraine.dev`                        | Caddy issues the HTTPS certificate for it; the dev domain is set in the compose file                             |
| `DATABASE_URL`                                                        | Dev Neon **pooled** connection string                | `topsprep-prod` Neon **pooled** string           | Runtime app connection (`PrismaService`'s driver adapter). Never point `dev` at prod data, or vice versa         |
| `DIRECT_URL`                                                          | Dev Neon **direct** connection string                | `topsprep-prod` Neon **direct** string           | Used only by Prisma Migrate — migrations need a direct connection, not pooled                                    |
| `REDIS_PASSWORD` / `REDIS_URL`                                        | Password for the dev Redis container                 | Password for the prod Redis container            | Set `REDIS_URL` only to use Upstash instead of the bundled container                                             |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`                            | Dev-only values                                      | Prod-only values, **never** reused from dev      | Two different 32+ char secrets — the API refuses to boot if they match. Rotate immediately if either leaks       |
| `COOKIE_SECURE`                                                       | `true` on the VM; `false` only on `http://localhost` | `true` (required)                                | The API refuses to boot in production without it                                                                 |
| `COOKIE_DOMAIN`                                                       | Dev parent domain, or empty                          | Prod parent domain, or empty                     | Empty = host-only cookie                                                                                         |
| `CORS_ALLOWED_ORIGINS`                                                | Dev app URLs (+ `localhost:3000`/`3001` locally)     | Prod app URLs only                               | Exact origins, comma-separated — never wildcarded (`CONVENTIONS.md` §4)                                          |
| `FRONTEND_URL`                                                        | Dev student app URL                                  | `https://pebble.lorraine.dev`                    | Google OAuth callback and Student password-reset links point here                                                |
| `ADMIN_FRONTEND_URL`                                                  | Dev admin app URL                                    | `https://admin.pebble.lorraine.dev`              | Password-reset links for ADMIN and ADMIN_REVIEWER accounts point here                                            |
| `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET` / `_CALLBACK_URL`                | Dev OAuth client                                     | Prod OAuth client                                | Google requires registered redirect URIs per client; can't share one between `localhost` and prod                |
| `GROQ_API_KEY` / `GROQ_MODEL` / `AI_PROVIDER_ORDER`                   | Separate Groq key                                    | Prod Groq key                                    | Groq is tried first; leave the key empty to run on Gemini alone                                                  |
| `AI_API_KEY` / `AI_MODEL`                                             | Separate Gemini key, ideally with a spend cap        | Prod Gemini key                                  | Gemini backup. Keeps runaway dev/test usage off the prod bill                                                    |
| `RESEND_API_KEY` / `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME`             | Dev values                                           | Prod values, verified sending domain             | Required in production                                                                                           |
| `B2_ENDPOINT` / `B2_KEY_ID` / `B2_APPLICATION_KEY` / `B2_BUCKET_NAME` | Separate dev bucket/credentials                      | Prod values, never reused from dev               | Required in production — the API refuses to boot without all four                                                |
| `API_PUBLIC_URL`                                                      | `http://localhost:3333` (default)                    | Same hostname as `API_DOMAIN`, `https://` scheme | Not boot-checked (has a default), but must be set for real in prod — a Content Bank image's URL is built from it |
| `JUDGE0_AUTH_TOKEN` / `JUDGE0_DB_PASSWORD` / `JUDGE0_REDIS_PASSWORD`  | —                                                    | Random secrets                                   | Prod stack only — dev uses prod's Judge0                                                                         |

Every variable belongs in its env template with a one-line comment (per `CONVENTIONS.md` §5 PR
checklist) — never committed with real values for either environment.

### Local development

Team members run the stack locally via Docker Compose for day-to-day work (Postgres and Redis via
`infra/docker-compose.yml`, currently pinned to `postgres:17-alpine`), pointing the backend at the
shared dev Neon database only when a task specifically needs it. This keeps local iteration fast
and avoids burning Neon's free-tier compute quota on normal dev work. **Keep the local Postgres
major version pinned to whatever Neon provisions**, so a migration behaves the same locally and on
Neon.

### Importing and publishing the simulation exam paper

1. Keep the paper JSON and its figure files outside the repo (or under git-ignored `packages/db/seed-data/private/`).
2. Point `DIRECT_URL` at the target database, then `pnpm import:simulation-exam <paper.json> --dry-run` (the script runs from `packages/db`, so give an absolute path or one relative to that folder), then run it for real (drafts only).
3. Figures are copied to `apps/student/public/question-images/`; commit those files so the Student app serves them.
4. Publish: `pnpm publish:simulation-exam --exam "<name>" --approved-by "<who>" --dry-run`, then without `--dry-run`.
5. A non-localhost host prints the host and also needs `--yes`. Re-running is a no-op; a partly published paper is refused. The publish script is the intended path to go live; approving the paper's drafts one at a time in the Review queue also works but leaves a partly published paper (hidden, and the script then refuses it) until the rest are approved.
6. The tables must exist first (`migrate:deploy`; see `docs/SCHEMA-CHANGES.md` §7b).

## 6. Monitoring

- `deploy.sh` checks `/health` after every deploy and fails the workflow if the API doesn't answer
  within 150 s.
- Watch Judge0 and the API especially during Mock Exam weeks — downtime mid-exam hurts the
  attempt (SRS Reliability requirements).

## 7. When the AWS credits run out (~April 2027)

The EC2 VM is the only paid component, and it runs on free credits expected to last until about
April 2027. Before then, decide one of:

- **Keep EC2 and pay for it** — budget for the instance (plus storage and data transfer) once the
  credits end. Nothing else in this doc changes.
- **Move the VM to a free host** — e.g. Oracle Cloud Always Free (the original plan). The stack
  is plain Docker Compose, so moving means: run `setup-vm.sh` on the new VM (it must be x86_64 —
  Judge0 is amd64-only), copy `infra/.env.prod`/`.env.dev`, point the DNS A records at the new
  VM, and update the `EC2_*`/`AWS_*` deploy secrets and steps in `deploy.yml`.

Neon and Vercel are on free plans and aren't affected.

## 8. Open items

- `infra/docker-compose.prod.yml` points to a runbook at `docs/instructions/PRODUCTION-DEPLOYMENT.md`
  that doesn't exist yet, and still carries a "TRIAL — not yet verified end-to-end" banner. Write
  the runbook (first-time VM setup, DNS, env files) and drop the banner once the stack is verified.
- Separate Judge0 instances for dev and prod are not needed today (shared is simpler and free), but
  revisit if dev testing ever slows down a live Mock Exam's submission queue.
