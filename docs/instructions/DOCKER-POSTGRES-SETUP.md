# Docker + Local PostgreSQL Setup

Companion to `docs/DEPLOYMENT.md` §5 ("Local development"). Follow this once per machine to get
Docker running, then use the test-run section any time you need to verify a Prisma migration
against a real PostgreSQL instance before it ships.

## Installation

### 1. Install WSL2

Open PowerShell as Administrator:

```powershell
wsl --install --no-distribution
```

Restart your PC.

Then check:

```powershell
wsl --status
```

It should show WSL 2 as the default.

> If `wsl --install` errors out about virtualization, it means virtualization is disabled in
> your BIOS/UEFI — reboot into firmware settings and enable Intel VT-x / AMD-V (sometimes labeled
> "Virtualization Technology"; the exact menu name varies by manufacturer).

### 2. Install Docker Desktop

In PowerShell:

```powershell
winget install -e --id Docker.DockerDesktop
```

During setup, keep WSL 2 enabled.

Open Docker Desktop and check:

- Use WSL 2 based engine ✅
- WSL Integration ✅

Then verify:

```powershell
docker --version
docker compose version
```

## Test-run: verifying a migration against real PostgreSQL

From the project root:

### 1. Install dependencies (first time only)

```powershell
pnpm install
```

### 2. Start PostgreSQL

```powershell
docker compose -f infra/docker-compose.yml up -d
docker compose -f infra/docker-compose.yml ps
```

Wait until PostgreSQL says `healthy`.

### 3. Set up your environment file

```powershell
Copy-Item .env.example .env
```

This one root `.env` is read by both `apps/api` and `packages/db` — there is no separate
`packages/db/.env`. No editing should be needed for local Docker — the values in `.env.example`
already match `infra/docker-compose.yml`.

### 4. Check migration status

```powershell
pnpm --filter @topsprep/db migrate:status
```

It should show the initial migration as not applied.

### 5. Apply the migration

```powershell
pnpm --filter @topsprep/db migrate:dev
```

This is the main test. If it completes without errors or drift warnings, the migration works on
real PostgreSQL.

### 6. Check the table

```powershell
pnpm --filter @topsprep/db studio
```

Check that `users` exists with: `id`, `email`, `password`, `role`, `createdAt`, `updatedAt`.

### 7. Optional: test the API

```powershell
pnpm --filter api dev
```

If the API starts successfully, Prisma can connect to PostgreSQL.

## Cleanup

```powershell
docker compose -f infra/docker-compose.yml down
```

This stops the container but keeps your data (in a named Docker volume) — running `up -d` again
later picks up right where you left off, migrations included. Only add `-v` if you actually want
to wipe the database and start fresh:

```powershell
docker compose -f infra/docker-compose.yml down -v
```
