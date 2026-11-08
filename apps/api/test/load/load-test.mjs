#!/usr/bin/env node
/**
 * Zero-dependency load test for the Student API: N virtual students each loop through a realistic
 * "open the app" session (dashboard, study plan, knowledge map, benchmark, practice overview,
 * mock-exam history) with 1-3s of think time, for a fixed duration. Reports per-endpoint
 * throughput, error counts and p50/p95/p99 latency, and exits non-zero if the run breaches the
 * thresholds (error rate > 1% or p95 > 1500ms) so it can gate a deploy.
 *
 * Auth: tokens are minted here with JWT_ACCESS_SECRET (same HS256 claims AuthService.issueSession
 * writes) for the users in load-users.json, so the run measures the API under load instead of
 * tripping the login rate limit. Run it ONLY against a local/dev API you own.
 *
 *   pnpm --filter @topsprep/db exec tsx src/dev-seed-load-users.ts 200
 *   JWT_ACCESS_SECRET=<same as the API> node apps/api/test/load/load-test.mjs \
 *     --base http://localhost:3333/api/v1 --users 200 --duration 60
 */
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg('base', 'http://localhost:3333/api/v1');
const virtualUsers = Number(arg('users', '100'));
const durationMs = Number(arg('duration', '60')) * 1000;
const secret = process.env.JWT_ACCESS_SECRET;
if (!secret) throw new Error("Set JWT_ACCESS_SECRET to the API's access secret.");
if (!/localhost|127\.0\.0\.1/.test(base) && process.env.LOAD_TEST_ALLOW_REMOTE !== '1') {
  throw new Error(
    'Refusing to load-test a non-local API. Set LOAD_TEST_ALLOW_REMOTE=1 if you own it.',
  );
}

const userIds = JSON.parse(
  readFileSync(fileURLToPath(new URL('./load-users.json', import.meta.url)), 'utf8'),
);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function mint(sub) {
  const now = Date.now();
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({
    sub,
    role: 'STUDENT',
    type: 'access',
    jti: randomUUID(),
    sid: randomUUID(),
    iatMs: now,
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 3600,
  });
  const sig = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

const SESSION = [
  '/student/dashboard/overview',
  '/student/study-plan/overview',
  '/student/progress/knowledge-map',
  '/student/progress/radar',
  '/student/practice/overview',
  '/student/mock-exam/history',
  '/student/mock-exam/eligibility',
];

const stats = new Map(); // path -> { ok, errs: {status: n}, ms: [] }
const record = (path, status, ms) => {
  const s = stats.get(path) ?? { ok: 0, errs: {}, ms: [] };
  if (status >= 200 && status < 300) s.ok++;
  else s.errs[status] = (s.errs[status] ?? 0) + 1;
  s.ms.push(ms);
  stats.set(path, s);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function student(index, deadline) {
  const token = mint(userIds[index % userIds.length]);
  while (Date.now() < deadline) {
    for (const path of SESSION) {
      if (Date.now() >= deadline) return;
      const t0 = performance.now();
      let status = 0;
      try {
        const res = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` } });
        status = res.status;
        await res.arrayBuffer();
      } catch {
        status = 0; // network error / connection refused
      }
      record(path, status, performance.now() - t0);
      await sleep(1000 + Math.random() * 2000);
    }
  }
}

console.warn(`Load test: ${virtualUsers} students for ${durationMs / 1000}s against ${base}`);
const deadline = Date.now() + durationMs;
await Promise.all(Array.from({ length: virtualUsers }, (_, i) => student(i, deadline)));

const pct = (arr, p) =>
  arr.sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))] ?? 0;
let total = 0,
  failed = 0,
  worstP95 = 0;
console.log(
  '\nendpoint'.padEnd(36),
  'reqs'.padStart(6),
  'p50'.padStart(7),
  'p95'.padStart(7),
  'p99'.padStart(7),
  '  errors',
);
for (const [path, s] of stats) {
  const n = s.ms.length,
    e = Object.values(s.errs).reduce((a, b) => a + b, 0);
  total += n;
  failed += e;
  const p95 = pct(s.ms, 0.95);
  worstP95 = Math.max(worstP95, p95);
  console.log(
    path.padEnd(35),
    String(n).padStart(6),
    pct(s.ms, 0.5).toFixed(0).padStart(6) + 'ms',
    p95.toFixed(0).padStart(6) + 'ms',
    pct(s.ms, 0.99).toFixed(0).padStart(6) + 'ms',
    ' ',
    e ? JSON.stringify(s.errs) : '-',
  );
}
const errRate = total ? failed / total : 1;
console.log(
  `\ntotal ${total} requests, ${(errRate * 100).toFixed(2)}% errors, worst p95 ${worstP95.toFixed(0)}ms`,
);
const pass = errRate <= 0.01 && worstP95 <= 1500;
console.log(pass ? 'PASS' : 'FAIL (thresholds: errors <= 1%, p95 <= 1500ms)');
process.exit(pass ? 0 : 1);
