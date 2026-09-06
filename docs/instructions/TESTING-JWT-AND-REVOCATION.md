# Testing JWT Issuance & Redis-Backed Revocation

Covers the two Auth backend tickets:

1. **JWT issuance, signing, and role-claim validation middleware** — every access token now
   carries a unique `jti` (plus the standard `iat`/`exp`); `JwtStrategy` verifies the signature,
   rejects expired tokens, and `RolesGuard` enforces `@Roles(...)` against the **server-verified**
   `role` claim (never a client-supplied field — `docs/CONVENTIONS.md` §4.2).
2. **JWT revocation via Redis (logout / forced session invalidation)** — a valid signature is no
   longer sufficient: a token must also _not_ be on a Redis revocation list.
   - `POST /auth/logout` — ends the current session (revokes that one token by its `jti`).
   - `POST /auth/logout?scope=all` — ends every session the caller holds, on every device.
   - `POST /admin/users/:id/revoke-sessions` — Admin-only forced invalidation of another user's
     sessions (e.g. compromised-account response).

The revocation list self-cleans: every Redis key is written with a TTL no longer than the token
it shadows could remain valid, so nothing accumulates.

---

## 0. What changed (file map)

| File                                                                 | Change                                                                               |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `apps/api/src/redis/redis.service.ts`, `redis.module.ts`, `index.ts` | New — shared `ioredis` connection, `@Global()` module.                               |
| `apps/api/src/auth/token-revocation.service.ts`                      | New — the Redis revocation list (per-token + per-user).                              |
| `apps/api/src/auth/strategies/jwt.strategy.ts`                       | `validate()` is now async and rejects a revoked / `jti`-less token.                  |
| `apps/api/src/auth/auth.service.ts`                                  | `issueSession` adds a `jti` to each token; new `logout` / `revokeAllSessions`.       |
| `apps/api/src/auth/auth.controller.ts`                               | New `POST /auth/logout` (`?scope=all` supported).                                    |
| `apps/api/src/admin/admin.controller.ts`, `admin.service.ts`         | New `POST /admin/users/:id/revoke-sessions`.                                         |
| `apps/api/src/auth/interfaces/authenticated-user.interface.ts`       | `request.user` now also carries `jti`, `issuedAt`, `expiresAt`.                      |
| `apps/api/src/config/app-config.service.ts`                          | New `redisUrl` and `isTest` getters.                                                 |
| `apps/api/src/app.module.ts`                                         | `RedisModule` wired in; `ThrottlerModule` skips rate limiting under `NODE_ENV=test`. |
| `infra/docker-compose.yml`                                           | New `redis` service (`redis:7-alpine`, port 6379, no volume — ephemeral).            |
| `apps/api/package.json`                                              | Adds `ioredis`.                                                                      |

---

## 1. Prerequisites

### 1.1 Install the new dependency

```powershell
pnpm install
```

(`ioredis` was added to `apps/api/package.json`.)

### 1.2 Start Postgres **and** Redis

```powershell
docker compose -f infra/docker-compose.yml up -d
docker compose -f infra/docker-compose.yml ps
```

Both `topsprep-postgres` and `topsprep-redis` should be `healthy`. Quick ping:

```powershell
docker exec topsprep-redis redis-cli ping   # -> PONG
```

### 1.3 Environment

`.env` (repo root) already has the keys this feature needs — confirm they're present:

```
REDIS_URL="redis://localhost:6379"
JWT_ACCESS_SECRET="...at least 32 chars..."
JWT_REFRESH_SECRET="...at least 32 chars..."
JWT_EXPIRES_IN="1h"
REFRESH_TOKEN_EXPIRES_IN="7d"
```

`REDIS_URL` is **required** — the API refuses to boot without it (`env.validation.ts`).

### 1.4 Migrate the database (first run only)

```powershell
pnpm --filter @topsprep/db migrate:deploy
```

---

## 2. Automated tests (fastest signal)

### 2.1 Unit tests — no infra needed

```powershell
pnpm --filter api test
```

Relevant specs:

- `src/auth/token-revocation.service.spec.ts` — Redis key names, TTL bounds, the per-user
  cutoff comparison (`iat <= cutoff` ⇒ revoked; a later `iat` still works).
- `src/auth/strategies/jwt.strategy.spec.ts` — a revoked `jti`, a per-user forced invalidation,
  and a legacy token with no `jti` are each rejected with `401`.
- `src/auth/auth.service.spec.ts` — every issued token gets a distinct `jti`; `logout` /
  `revokeAllSessions` delegate to the revocation list.

### 2.2 End-to-end tests — needs Postgres + Redis running

```powershell
pnpm --filter api test:e2e
```

`test/auth.e2e-spec.ts` › **"logout / JWT revocation"** drives the real flow over HTTP:

- an unauthenticated logout is `401`;
- after `POST /auth/logout` the same (still in-date) token is rejected on the next request;
- the refresh-token cookie is cleared;
- `?scope=all` kills two independently-issued sessions at once;
- logging in again after `scope=all` produces a working token (forced invalidation ends
  sessions, it doesn't lock the account).

> Rate limiting is auto-disabled under `NODE_ENV=test` (vitest sets it), so the suite's many
> `/auth/*` calls from one IP don't trip the per-IP cap.

---

## 3. Manual API testing

Start the API:

```powershell
pnpm --filter api dev
# API on http://localhost:3333, prefix /api/v1
```

Watch the revocation list live in a second terminal:

```powershell
docker exec -it topsprep-redis redis-cli
127.0.0.1:6379> MONITOR
```

### 3.1 PowerShell walkthrough

```powershell
$base = "http://localhost:3333/api/v1"
$email = "revoke.test.$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())@example.com"
$body  = @{ email = $email; password = "Sup3rSecret!" } | ConvertTo-Json

# 1. Register -> returns { user, accessToken }
$session = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType "application/json" -Body $body
$token = $session.accessToken
$token

# 2. Inspect the payload — note sub, role, jti, iat, exp
$payload = $token.Split(".")[1].Replace("-", "+").Replace("_", "/")
switch ($payload.Length % 4) { 2 { $payload += "==" } 3 { $payload += "=" } }
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json

# 3. Log out this session -> 204
Invoke-WebRequest -Method Post -Uri "$base/auth/logout" -Headers @{ Authorization = "Bearer $token" } |
  Select-Object -ExpandProperty StatusCode

# 4. Reuse the SAME token — now rejected even though it hasn't expired -> 401
try {
  Invoke-WebRequest -Method Post -Uri "$base/auth/logout" -Headers @{ Authorization = "Bearer $token" }
} catch {
  $_.Exception.Response.StatusCode.value__   # 401
}

# 5. Confirm the Redis key (TTL ~= remaining token lifetime, <= 3600s + 60s skew buffer)
docker exec topsprep-redis redis-cli --scan --pattern "revoked:jti:*"
```

### 3.2 `scope=all` — end every session

```powershell
# Two separate logins for the same account = two tokens
$t1 = (Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" -Body $body).accessToken
$t2 = (Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" -Body $body).accessToken

# End all sessions, called with t1
Invoke-WebRequest -Method Post -Uri "$base/auth/logout?scope=all" -Headers @{ Authorization = "Bearer $t1" } |
  Select-Object -ExpandProperty StatusCode      # 204

# BOTH tokens are now dead
foreach ($t in @($t1, $t2)) {
  try { Invoke-WebRequest -Method Post -Uri "$base/auth/logout" -Headers @{ Authorization = "Bearer $t" } }
  catch { $_.Exception.Response.StatusCode.value__ }   # 401, 401
}

docker exec topsprep-redis redis-cli --scan --pattern "revoked:user:*"   # revoked:user:<uuid>

# Logging in again works immediately — the new token's iat is past the cutoff
$t3 = (Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" -Body $body).accessToken
Invoke-WebRequest -Method Post -Uri "$base/auth/logout" -Headers @{ Authorization = "Bearer $t3" } |
  Select-Object -ExpandProperty StatusCode      # 204
```

### 3.3 Admin forced invalidation (`POST /admin/users/:id/revoke-sessions`)

Needs an **Admin** access token. There's no Admin self-serve registration, so promote a user
directly in the DB, then log in as them:

```powershell
# Promote the account created above to ADMIN
docker exec topsprep-postgres psql -U topsprep -d topsprep_dev -c `
  "UPDATE users SET role='ADMIN' WHERE email='$email';"

$adminToken = (Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" -Body $body).accessToken

# Some other user whose sessions we want to kill
$victimEmail = "victim.$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())@example.com"
$victimBody  = @{ email = $victimEmail; password = "Sup3rSecret!" } | ConvertTo-Json
$victim = Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType "application/json" -Body $victimBody
$victimToken = $victim.accessToken
$victimId    = $victim.user.id

# Admin ends all of the victim's sessions -> 204
Invoke-WebRequest -Method Post -Uri "$base/admin/users/$victimId/revoke-sessions" `
  -Headers @{ Authorization = "Bearer $adminToken" } | Select-Object -ExpandProperty StatusCode

# Victim's token no longer works -> 401
try { Invoke-WebRequest -Method Post -Uri "$base/auth/logout" -Headers @{ Authorization = "Bearer $victimToken" } }
catch { $_.Exception.Response.StatusCode.value__ }
```

**Authorization checks on the same endpoint:**

| Caller                    | Expected                                             |
| ------------------------- | ---------------------------------------------------- |
| No `Authorization` header | `401`                                                |
| Valid **student** token   | `403` (fails `RolesGuard`)                           |
| Revoked/expired token     | `401` (fails `JwtStrategy` before `RolesGuard` runs) |
| Valid **admin** token     | `204`                                                |

### 3.4 curl / bash equivalent

```bash
BASE=http://localhost:3333/api/v1
EMAIL="revoke.$(date +%s)@example.com"

REG=$(curl -s -X POST $BASE/auth/register -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"Sup3rSecret!\"}")
TOKEN=$(echo "$REG" | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')

# decode payload
echo "$TOKEN" | cut -d. -f2 | tr '_-' '/+' | base64 -d; echo

curl -s -o /dev/null -w "logout: %{http_code}\n" -X POST $BASE/auth/logout -H "Authorization: Bearer $TOKEN"
curl -s -o /dev/null -w "reuse:  %{http_code}\n" -X POST $BASE/auth/logout -H "Authorization: Bearer $TOKEN"  # 401
docker exec topsprep-redis redis-cli keys 'revoked:*'
```

---

## 4. Testing from the browser / UI

Both clients (`apps/admin`, `apps/student`) currently have **login/register forms only** — there
is no logout button and no wiring that attaches the access token to later requests yet
(`apps/*/lib/auth-api.ts`). So the UI can get you a real token, and you drive logout from the
devtools console:

1. `pnpm --filter api dev` and `pnpm --filter student dev` (or `--filter admin`).
2. Open the client, sign in through the form with a real account.
3. The `AuthSession` (`{ user, accessToken }`) is what `login()` returns. In the current code the
   page doesn't persist it, so grab a token straight from the network tab: open **DevTools →
   Network**, submit the form, click the `login` request, copy `accessToken` from the JSON
   response. The `Set-Cookie: refreshToken=...; HttpOnly` is visible on that response too.
4. In the **Console**, exercise logout against that token:

   ```js
   const token = 'PASTE_ACCESS_TOKEN';
   const base = 'http://localhost:3333/api/v1';

   // ends this session
   await fetch(`${base}/auth/logout`, {
     method: 'POST',
     headers: { Authorization: `Bearer ${token}` },
     credentials: 'include',
   }); // -> 204, and clears the refreshToken cookie

   // same token again -> 401
   (
     await fetch(`${base}/auth/logout`, {
       method: 'POST',
       headers: { Authorization: `Bearer ${token}` },
     })
   ).status;
   ```

5. Check **Application → Cookies** — `refreshToken` is gone after the `204`.
6. Confirm server-side in `redis-cli`: `KEYS revoked:*`.

### Wiring a real logout button (for whoever picks up the frontend ticket)

Add to `apps/<app>/lib/auth-api.ts`:

```ts
/**
 * @description Calls `POST /auth/logout`. Pass `scope: 'all'` to end every session on every
 * device. `credentials: 'include'` so the browser also drops the cleared refresh-token cookie.
 * @param accessToken - The in-memory access token for the current session.
 * @param scope - `'all'` for logout-everywhere; omit for just this session.
 */
export async function logout(accessToken: string, scope?: 'all'): Promise<void> {
  const url = `${API_BASE_URL}/auth/logout${scope === 'all' ? '?scope=all' : ''}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
  });
  if (!response.ok) throw new Error(`Logout failed: ${response.status}`);
}
```

Then the button's handler calls `logout(token)` and clears the in-memory token / redirects to
the sign-in page.

---

## 5. Inspecting Redis directly

```powershell
docker exec -it topsprep-redis redis-cli

127.0.0.1:6379> KEYS revoked:*
127.0.0.1:6379> GET revoked:user:<user-uuid>     # epoch-seconds cutoff
127.0.0.1:6379> TTL revoked:jti:<jti>            # seconds until this entry self-evicts
127.0.0.1:6379> FLUSHALL                         # wipe everything (dev only)
```

Key shapes:

| Key                     | Value         | TTL                              | Meaning                                              |
| ----------------------- | ------------- | -------------------------------- | ---------------------------------------------------- |
| `revoked:jti:<jti>`     | `"1"`         | token `exp` − now (+60s)         | this one access token is logged out                  |
| `revoked:user:<userId>` | epoch seconds | one access-token lifetime (+60s) | every token for this user with `iat` ≤ value is dead |

---

## 6. Troubleshooting

| Symptom                                                                  | Cause / fix                                                                                                                              |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| API exits at boot with `Invalid environment configuration ... REDIS_URL` | `REDIS_URL` missing from `.env`.                                                                                                         |
| API logs `Redis connection error: connect ECONNREFUSED 127.0.0.1:6379`   | Redis container not up — `docker compose -f infra/docker-compose.yml up -d`.                                                             |
| Every protected request is `401` right after login                       | The token predates this change (no `jti`) — get a fresh one; or Redis has a stale `revoked:user:*` from testing — `FLUSHALL`.            |
| `POST /auth/logout` returns `429` in a script/manual run                 | Real per-IP rate limit on `/auth/*` (5 per 15 min). It's only disabled under `NODE_ENV=test`; wait, or use fewer login/register calls.   |
| `test:e2e` fails with `429`                                              | Postgres/Redis not running, so the app fell back to a path that didn't skip throttling — bring both up and re-run.                       |
| Admin endpoint returns `401` for an account you think is an admin        | The JWT still says `role: STUDENT` — you promoted the row _after_ that token was issued. Log in again to mint a token with the new role. |
