# Connecting to the Database — Local, Neon Dev, Neon Prod

Companion to `docs/DEPLOYMENT.md` §5 ("Per-environment configuration") and
`docs/instructions/DOCKER-POSTGRES-SETUP.md` (local Docker install). This doc covers which
target to use day-to-day, how to point the project at each one, and pitfalls the team has
actually hit while doing this.

**Default to local Docker for everything.** Only reach for Neon dev when you specifically need
to verify something against a real hosted Postgres (e.g. confirming a migration behaves the same
way on Neon as it does locally). Neon's free tier is a **shared** 100 CU-hours/month across the
whole team — five people doing routine dev work against it burns through that fast.

## The two env vars, and the one file they live in

| Variable       | Used by                                                    | Connection type     |
| -------------- | ---------------------------------------------------------- | ------------------- |
| `DATABASE_URL` | Runtime app connection (`PrismaService`'s driver adapter)  | **Pooled**          |
| `DIRECT_URL`   | Prisma Migrate only (`packages/db/prisma.config.ts`, seed) | **Direct/unpooled** |

Both are read from the **repo root `.env`** — there is no separate `packages/db/.env`.
`packages/db/prisma.config.ts` says so explicitly in a comment; don't recreate that file if you
find it missing or delete one if you find it present, it shouldn't exist.

> **Neon gives you two different connection strings per project** — pooled (hostname has
> `-pooler` in it) and direct. Pasting the same string into both `DATABASE_URL` and `DIRECT_URL`
> doesn't error immediately; Prisma Migrate will eventually behave oddly against the pooler
> instead of failing loudly. Always copy each from its own field in the Neon console.

## 1. Local (default — most of the time)

Already covered in full in `docs/instructions/DOCKER-POSTGRES-SETUP.md`. Summary:

```powershell
docker compose -f infra/docker-compose.yml up -d
Copy-Item .env.example .env   # first time only — values already match the compose file
pnpm --filter @topsprep/db migrate:dev
```

No Neon console access needed for this path at all.

## 2. Neon dev — when you need to test against real hosted Postgres

You need to be added as a member of the Neon project first — ask whoever created
`topsprep-dev` to invite you from the Neon console (**Project → Settings → People**).

### 1. Get the two connection strings

Neon console → `topsprep-dev` project → **Connection Details**. Copy:

- **Pooled connection** → this is `DATABASE_URL`
- **Direct connection** → this is `DIRECT_URL`

Keep the `?sslmode=require&channel_binding=require` query params — don't trim them.

### 2. Point root `.env` at them

Edit the repo root `.env` and temporarily replace both values:

```
DATABASE_URL="<pooled connection string from Neon console>"
DIRECT_URL="<direct connection string from Neon console>"
```

### 3. Confirm you're actually pointed at Neon before running anything

```powershell
pnpm --filter @topsprep/db migrate:status
```

The output's `Datasource "db":` line prints the host it's talking to — check it says
`....neon.tech`, not `localhost`, before applying or seeding anything.

### 4. Run what you needed to test

```powershell
pnpm --filter @topsprep/db migrate:deploy   # NOT migrate:dev — see warning below
pnpm --filter @topsprep/db seed             # only if you need the two CompetencyDomain rows present
```

> **Use `migrate:deploy`, not `migrate:dev`, against Neon dev.** `migrate dev` provisions a
> throwaway shadow database to diff against (extra CU burn on a shared quota) and can prompt to
> reset the target database if it detects drift — on a database other teammates may also be
> using, that's a real way to lose someone else's test data. `migrate dev` is for local Docker
> only, where resets are cheap and yours alone.

### 5. Revert `.env` back to local when you're done

Assumes Docker's already installed and set up (`docs/instructions/DOCKER-POSTGRES-SETUP.md`) —
this is just pointing `.env` back at it, not a fresh install.

1. Make sure Docker's running: `docker compose -f infra/docker-compose.yml ps` → should show
   `healthy`.
2. Edit root `.env` and replace both lines with:
   ```
   DATABASE_URL="postgresql://topsprep:topsprep@localhost:5432/topsprep_dev"
   DIRECT_URL="postgresql://topsprep:topsprep@localhost:5432/topsprep_dev"
   ```
   (same values as `.env.example`.)
3. Confirm it took: `pnpm --filter @topsprep/db migrate:status` — the `Datasource "db":` line
   should say `localhost`, not `....neon.tech`.

No migration or seed needed afterward — your local DB already has whatever state you left it in.
Leaving `.env` pointed at Neon means your next `pnpm dev` or migration run silently targets the
shared dev database instead of your own local one, which is why this step matters even though
it's easy to forget.

## 3. Neon prod — deploy-only, never local

There is currently no deploy pipeline wired up (`docs/DEPLOYMENT.md` §6 lists this as an open
item), so as of this writing `topsprep-prod` exists but has no migrations applied and no runtime
ever points at it.

Once a pipeline exists, the rule stays the same as documented in `docs/DEPLOYMENT.md` §5:
**prod connection strings never go in a repo file, ever** — not root `.env`, not a `.env.local`,
not a comment, nowhere. They live only in the deploy platform's secret store (Vercel project
settings, or wherever the API host ends up being). Migrations against prod run through
`migrate:deploy` from CI/the deploy step, never by hand from a laptop.

If you ever have a legitimate reason to inspect `topsprep-prod` directly (debugging a live
incident), get the connection string from whoever holds it, run only read queries, and don't put
the string in `.env` even temporarily — export it as a shell environment variable for that one
command instead.

## Troubleshooting

**`SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string`** — this means
`DATABASE_URL`/`DIRECT_URL` came back `undefined` at the point Prisma tried to connect (the
adapter then silently fell back to `pg`'s local-connection defaults, which hit whatever Postgres
happens to be running on `localhost:5432` with no password). Usually caused by root `.env` not
existing yet, or being in the wrong directory relative to where a script resolves it from. Not a
credentials problem — check the `.env` file is actually where the failing script expects it.

**Migration behaves differently on Neon than locally** — first check the Postgres major version
matches. `infra/docker-compose.yml` is pinned to `postgres:17-alpine`; if Neon ever provisions a
different major for a new project, `docs/DEPLOYMENT.md` §5 says to update the compose pin to
match, not the other way around.
