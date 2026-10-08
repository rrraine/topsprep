# Production Deployment — runbook

> **🧪 TRIAL — NOT YET VERIFIED.** This stack (including the AWS EC2 `t3.small` path) has not
> been deployed end-to-end yet. In particular, Judge0 running on AWS EC2 (cgroup v1 on Ubuntu
> 22.04, 2 GB RAM + swap) is untested. Treat every step as a first trial run: note anything that
> fails or differs, and update this runbook. Remove this banner only after a successful deploy
> where the step 7 Judge0 check returns `Accepted`.

Step-by-step for standing up `prod` (docs/DEPLOYMENT.md has the _why_; this is the _how_).
Everything here also works for an always-on `dev` stack — use separate resources and secrets.

```
 Vercel ──────────────┐            ┌──────────── x86_64 Ubuntu 22.04 VM ─────────────┐
  app.example.com     │  HTTPS     │  Caddy :443 ──► api (NestJS) ──► judge0-server   │
  (Student PWA)       ├───────────►│   (TLS)          │      │         judge0-workers │
  admin.example.com   │            │                  │      └► redis  judge0-db/redis │
  (Admin Panel)       │            └──────────────────┼──────────────────────────────┘
                      │                               ├──► Neon Postgres (topsprep-prod)
                      │                               └──► Gemini · Resend · Google OAuth
```

Files: `apps/api/Dockerfile`, `infra/docker-compose.prod.yml`, `infra/Caddyfile`,
`infra/.env.prod.example`, `infra/scripts/setup-vm.sh`.

---

## 1. Pick the VM — must be x86_64

The `judge0/judge0:1.13.1` image is published for **amd64 only**, so an ARM VM (including
Oracle Always Free's Ampere A1) cannot run Judge0. Judge0 also needs cgroup v1, so it must be a
real VM, not a PaaS container.

| Spec    | Minimum                                         |
| ------- | ----------------------------------------------- |
| CPU/RAM | 2 vCPU / 2 GB (4 GB comfortable for Mock Exams) |
| OS      | **Ubuntu 22.04 LTS, x86_64**                    |
| Disk    | 25 GB+ (Judge0's image alone is several GB)     |
| Network | Public IPv4; inbound 22, 80, 443 open           |

Examples: DigitalOcean / Vultr / Hetzner ~$6–12/mo, AWS EC2 `t3.small`, Azure B-series (the
GitHub Student Pack and Azure for Students include credits). On cloud providers with a separate
network firewall (AWS security group, Oracle security list, Azure NSG), open 80/443 there too.

### On AWS (Free plan)

New AWS accounts get up to **$200 credit for 6 months** (a card is required at sign-up for
identity verification). On the Free plan only these instance types are allowed:
`t3.micro`, `t3.small`, `t4g.*` (ARM — **not** usable for Judge0), `c7i-flex.large`,
`m7i-flex.large`. Use **`t3.small`** (2 vCPU / 2 GB, x86):

| Line item (Singapore, approx.) | /month   |
| ------------------------------ | -------- |
| `t3.small` on-demand, 24/7     | ~$19     |
| 30 GB gp3 EBS                  | ~$3      |
| Public IPv4 address            | ~$3.60   |
| **Total**                      | **~$26** |

That's ~$155 over 6 months — inside the $200 (check the AWS Pricing Calculator; prices change). `setup-vm.sh` adds 2 GB swap automatically on a
2 GB VM. Launch settings:

- Region `ap-southeast-1` (Singapore) — closest to the pilot users.
- AMI: **Ubuntu Server 22.04 LTS (HVM), SSD, 64-bit (x86)**.
- Storage: 30 GB gp3.
- Security group inbound: 22 from _your IP only_, 80 and 443 from anywhere.
- Allocate an **Elastic IP** and attach it, so the DNS record survives stop/start.
- Set an AWS **budget alert** (e.g. $25/month) under Billing → Budgets.

**Watch the 6-month cutoff:** a Free-plan account closes itself after 6 months or when credits
run out. If the pilot runs longer, upgrade to the Paid plan before then (remaining credits carry
over) — or move to a teammate's fresh account by repeating this runbook.

## 2. Domain + DNS

The refresh-token cookie is `SameSite=Strict`, so the frontends and API must share one
registrable domain — `*.vercel.app` + a VM IP will **not** keep users logged in.

| Record                      | Points to                |
| --------------------------- | ------------------------ |
| `api.example.com` (A)       | the VM's public IP       |
| `app.example.com` (CNAME)   | Vercel (student project) |
| `admin.example.com` (CNAME) | Vercel (admin project)   |

## 3. Prepare the VM

```bash
ssh ubuntu@<vm-ip>
git clone https://github.com/rrraine/topsprep.git && cd topsprep
sudo bash infra/scripts/setup-vm.sh     # Docker, firewall, cgroup v1
sudo reboot
# reconnect, then:
stat -fc %T /sys/fs/cgroup              # must print: tmpfs   (cgroup2fs = still v2, Judge0 will fail)
```

## 4. External services

| Service      | Do this                                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| Neon         | Create project `topsprep-prod` (Postgres 17 — match `infra/docker-compose.yml`). Copy the pooled and direct URLs. |
| Google OAuth | New OAuth client for prod; authorized redirect URI `https://api.example.com/api/v1/auth/google/callback`.         |
| Gemini       | Prod API key from Google AI Studio, with a spend cap.                                                             |
| Resend       | Verify the sending domain (SPF/DKIM DNS records). **Required** — the API won't boot in prod without the key.      |
| Upstash      | Optional — the stack ships its own Redis. Only needed if you'd rather not run Redis on the VM.                    |

## 5. Configure secrets

```bash
cp infra/.env.prod.example infra/.env.prod
chmod 600 infra/.env.prod
nano infra/.env.prod          # fill every value; generate secrets as the file header shows
```

## 6. Build, migrate, start

```bash
C="docker compose --env-file infra/.env.prod -f infra/docker-compose.prod.yml"

$C build
$C run --rm migrate           # prisma migrate deploy against Neon
$C up -d
$C ps                         # all services "running"/"healthy"
```

Optional one-time seed: `$C run --rm migrate pnpm --filter @topsprep/db seed`.

## 7. Verify

```bash
curl https://api.example.com/health                     # {"status":"ok",...}

# Judge0 end-to-end from inside the API container (Judge0 is not public):
$C exec api node -e "
  fetch('http://judge0-server:2358/submissions?base64_encoded=false&wait=true', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Auth-Token': process.env.JUDGE0_AUTH_TOKEN },
    body: JSON.stringify({ language_id: 71, source_code: 'print(1+1)' }),
  }).then(r => r.json()).then(j => console.log(j.status, j.stdout))"
# expect: { id: 3, description: 'Accepted' } 2
```

`Internal Error` (status 13) here means the host is still on cgroup v2 — recheck step 3.

## 8. Frontends on Vercel

Create **two** Vercel projects from the repo, one per app:

| Setting               | Student                                                                    | Admin                                                                        |
| --------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Root Directory        | `apps/student`                                                             | `apps/admin`                                                                 |
| Framework             | Next.js (auto-detected; Turborepo-aware)                                   | Next.js                                                                      |
| Domain                | `app.example.com`                                                          | `admin.example.com`                                                          |
| `NEXT_PUBLIC_API_URL` | `https://api.example.com`                                                  | `https://api.example.com`                                                    |
| Cross-app URLs        | `ADMIN_APP_URL`, `NEXT_PUBLIC_ADMIN_APP_URL` = `https://admin.example.com` | `STUDENT_APP_URL`, `NEXT_PUBLIC_STUDENT_APP_URL` = `https://app.example.com` |

`NEXT_PUBLIC_*` values are baked in at build time — redeploy after changing them. Then make sure
`CORS_ALLOWED_ORIGINS` and `FRONTEND_URL` in `infra/.env.prod` match these exact origins, and
restart the API (`$C up -d api`).

## 9. Updating a running deployment

```bash
cd topsprep && git pull
$C build
$C run --rm migrate           # no-op when there are no new migrations
$C up -d
docker image prune -f
```

Logs: `$C logs -f api` (or `judge0-workers`, `caddy`).

## Notes

- Only Caddy publishes ports. Judge0, both Redis instances and the API itself are internal to
  the compose network — Judge0 must stay that way (design rule #6).
- `TRUST_PROXY_HOPS=1` is set by the compose file so per-IP rate limits see real client IPs
  through Caddy. Don't put a second proxy/CDN in front without bumping it.
- Judge0 data (`judge0-db-data` volume) is just its submission queue — safe to lose. App data
  lives only in Neon.
