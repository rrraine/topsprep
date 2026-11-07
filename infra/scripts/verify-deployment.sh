#!/usr/bin/env bash
# Black-box smoke test of a DEPLOYED API (prod or the dev VM). Run it from your laptop, not the VM,
# so it sees what the internet sees:
#
#   bash infra/scripts/verify-deployment.sh https://api.example.com https://app.example.com
#
# args: <api-base-url> <allowed-frontend-origin>
# Each check prints PASS/FAIL; the script exits non-zero if any FAIL. It sends only a handful of
# requests, but check 9 deliberately trips the login rate limit for YOUR IP for ~15 minutes.
set -u
API="${1:?usage: verify-deployment.sh <api-url> <frontend-origin>}"
ORIGIN="${2:?usage: verify-deployment.sh <api-url> <frontend-origin>}"
HOST="$(echo "$API" | sed -E 's#https?://([^/:]+).*#\1#')"
FAILS=0
pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAILS=$((FAILS + 1)); }
check() { if eval "$2"; then pass "$1"; else fail "$1"; fi; }
hdrs() { curl -sSI --max-time 15 "$@" 2>/dev/null | tr -d '\r'; }

echo "== $API (frontend origin: $ORIGIN)"

# 1. Up, and over valid HTTPS (curl fails on a bad/expired certificate without -k).
check "1  GET /health returns 200 over HTTPS with a valid certificate" \
  '[ "$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" "$API/health")" = "200" ]'

# 2. Plain HTTP must not serve the API (Caddy redirects to HTTPS).
check "2  http:// redirects to https://" \
  'hdrs "http://$HOST/health" | grep -qiE "^HTTP/[0-9.]+ 30[1278]|^location: https://"'

# 3. Helmet / HSTS headers (this review's item 1).
H="$(hdrs "$API/health")"
check "3a Strict-Transport-Security present"   'echo "$H" | grep -qi "^strict-transport-security:"'
check "3b X-Content-Type-Options: nosniff"      'echo "$H" | grep -qi "^x-content-type-options: nosniff"'
check "3c Content-Security-Policy present"      'echo "$H" | grep -qi "^content-security-policy:"'
check "3d X-Powered-By is not leaked"           '! echo "$H" | grep -qi "^x-powered-by:"'

# 4. CORS: the real frontend is allowed; a random origin is not.
check "4a CORS allows the frontend origin" \
  'hdrs -X OPTIONS -H "Origin: $ORIGIN" -H "Access-Control-Request-Method: GET" "$API/api/v1/auth/login" | grep -qi "^access-control-allow-origin: $ORIGIN"'
check "4b CORS refuses an unknown origin" \
  '! hdrs -X OPTIONS -H "Origin: https://evil.example" -H "Access-Control-Request-Method: GET" "$API/api/v1/auth/login" | grep -qi "^access-control-allow-origin:"'

# 5. Protected routes reject anonymous callers.
check "5a /student/dashboard/overview without a token -> 401" \
  '[ "$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" "$API/api/v1/student/dashboard/overview")" = "401" ]'
check "5b a forged bearer token -> 401" \
  '[ "$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" -H "Authorization: Bearer a.b.c" "$API/api/v1/student/dashboard/overview")" = "401" ]'

# 6. Internal services must NOT be reachable from the internet (only 80/443 should be open).
for port in 5432 6379 2358 3333; do
  check "6  port $port is closed to the internet" \
    '! (timeout 5 bash -c "</dev/tcp/$HOST/'"$port"'" 2>/dev/null)'
done

# 7. A bad login is a clean 401, never a 500 (proves DB + Redis are wired up).
check "7  bad login -> 401 (DB and Redis reachable)" \
  '[ "$(curl -sS --max-time 20 -o /dev/null -w "%{http_code}" -H "Content-Type: application/json" -d "{\"email\":\"nobody@example.com\",\"password\":\"Wrong-pass1\"}" "$API/api/v1/auth/login")" = "401" ]'

# 8. The public resend route answers identically for unknown emails (no account enumeration).
R="$(curl -sS --max-time 15 -H "Content-Type: application/json" -d '{"email":"nobody-at-all@example.com"}' "$API/api/v1/auth/request-verification-email")"
check "8  request-verification-email gives the generic answer for an unknown email" \
  'echo "$R" | grep -q "If that account still needs verifying"'

# 9. Login brute force is rate limited (5 / 15 min per IP). Last, because it locks your IP out.
LAST=""
for i in 1 2 3 4 5 6 7 8; do
  LAST="$(curl -sS --max-time 20 -o /dev/null -w "%{http_code}" -H "Content-Type: application/json" \
    -d "{\"email\":\"ratelimit-probe-$i@example.com\",\"password\":\"Wrong-pass1\"}" "$API/api/v1/auth/login")"
done
check "9  repeated bad logins end in 429 (rate limit active)" '[ "$LAST" = "429" ]'

echo
if [ "$FAILS" -eq 0 ]; then echo "ALL CHECKS PASSED"; else echo "$FAILS CHECK(S) FAILED"; fi
exit "$FAILS"
