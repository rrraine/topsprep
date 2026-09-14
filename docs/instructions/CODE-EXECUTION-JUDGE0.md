# Code Execution — Judge0 (Execution Service module)

Implements the `[BE]` Execution Service: runs a coding practice item's source against its test
cases via self-hosted **Judge0** and returns pass/fail per case. Judge0 is reached **only**
through `apps/api/src/execution/` (design rule #6, `docs/ARCHITECTURE.md` §4).

---

## 1. What was added

| File                                                        | Purpose                                                                                |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `apps/api/src/execution/execution.service.ts`               | The Judge0 HTTP client: submit-batch → poll → map to a verdict.                        |
| `apps/api/src/execution/execution.module.ts`                | Internal-only module (no controller). Exports `ExecutionService`.                      |
| `apps/api/src/execution/constants/execution.constant.ts`    | Supported-language map, limits, poll config, Judge0 status ids.                        |
| `apps/api/src/execution/execution.service.spec.ts`          | 13 unit tests (mocked Judge0).                                                         |
| `packages/types/src/interfaces/code-execution.interface.ts` | `CodeExecutionRequest` / `CodeExecutionResult` / `CodeTestCase` — shared FE/BE shapes. |
| `apps/api/src/config/*`                                     | `JUDGE0_AUTH_TOKEN` env var + `AppConfigService.judge0AuthToken`.                      |
| `infra/docker-compose.yml`                                  | `judge0-server`, `judge0-workers`, `judge0-db`, `judge0-redis`.                        |

`ExecutionModule` is registered in `app.module.ts` but has **no HTTP route** — `StudentService`
calls `ExecutionService.run()` and exposes it at `POST /student/practice/run-code`.

### Mock Exam context (design rule #5)

`POST /student/practice/run-code` accepts an optional `context` field:

| `context`            | response shape        | notes                                                                   |
| -------------------- | --------------------- | ----------------------------------------------------------------------- |
| `practice` (default) | `CodeExecutionResult` | full verdict + per-case pass/fail                                       |
| `mock-exam`          | `MockExamRunResult`   | compile status + raw stdout/stderr per case, **no verdict of any kind** |

The redaction happens in `StudentService.runCode()` (`redactRunResultForMockExam`), before the
controller serialises the response — a student cannot read pass/fail off the network tab
mid-attempt. `ExecutionService` stays context-agnostic and always returns the full result; the
withholding is `student/`'s job, per design rule #5. The Mock Exam UI (`<MockExamShell />` →
`<CodeExecutionPanelSlot />`) only ever renders stdout/stderr and a compile error, never a
verdict. Scoring runs server-side after the whole exam is submitted.

---

## 2. Config

```
JUDGE0_BASE_URL="http://localhost:2358"          # required
JUDGE0_AUTH_TOKEN="topsprep-local-judge0-token"  # sent as X-Auth-Token; must match AUTHN_TOKEN
```

`JUDGE0_AUTH_TOKEN` is optional (defaults to empty) so the API still boots against a Judge0
instance with auth disabled. If the instance requires it and the value is wrong/empty, calls
fail with a clear `503` from `ExecutionService`, not a boot crash.

## 3. Supported languages

Small, TOPCIT-relevant set (`execution.constant.ts` — add an entry there and nowhere else):

| slug         | Judge0 id |                 |
| ------------ | --------- | --------------- |
| `python`     | 71        | Python 3.8.1    |
| `java`       | 62        | OpenJDK 13.0.1  |
| `c`          | 50        | GCC 7.4.0       |
| `cpp`        | 54        | GCC 7.4.0       |
| `javascript` | 63        | Node.js 12.14.0 |

## 4. The API contract

```ts
ExecutionService.run({
  language: 'python',
  sourceCode: '...',
  testCases: [{ stdin: '3 4', expectedOutput: '7', name: 'example' }, ...],
}): Promise<CodeExecutionResult>
```

`CodeExecutionResult.verdict`:

| verdict             | meaning                                                                                |
| ------------------- | -------------------------------------------------------------------------------------- |
| `passed`            | every test case accepted                                                               |
| `failed`            | compiled and ran, but ≥1 case wrong / runtime-error / TLE                              |
| `compilation-error` | never ran — see `compileOutput`                                                        |
| `queued`            | Judge0 still working after the 10s poll budget — caller retries (`ARCHITECTURE.md` §6) |

Per-case `status`: `passed` · `wrong-output` · `runtime-error` · `time-limit-exceeded` ·
`internal-error`. Trailing whitespace is ignored in the output comparison (Judge0 default), so a
missing final newline is not a failure.

The service always returns the full result. **Withholding feedback during a Mock Exam is the
caller's job** (design rule #5), not this service's.

---

## 5. Running the tests

```powershell
pnpm --filter api test        # includes execution.service.spec.ts (13 cases), no infra needed
```

The tests mock `fetch`, so they cover: all-pass, wrong-answer, compilation error, runtime error,
time-limit-exceeded, the `queued` path, poll-then-resolve, unsupported language, empty test
cases, Judge0 `503`, network failure, partial-token rejection, and the outgoing request shape
(`X-Auth-Token` header, batch body).

---

## 6. ⚠️ Running Judge0 for real

The engine in `infra/docker-compose.yml` **will not execute code on Docker Desktop / WSL2**.
Judge0 1.13.1's `isolate` sandbox needs a Linux host on **cgroup v1**; Docker Desktop/WSL2 is
cgroup v2, and submissions come back as `Internal Error` (status 13, `rb_sysopen /box/script.py`).

Pick one:

| Option                                             | How                                                                                                                                                                                    | Notes                                               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Dedicated Linux VM** (recommended for demo/prod) | Ubuntu 22.04, add `systemd.unified_cgroup_hierarchy=0` to `GRUB_CMDLINE_LINUX`, `update-grub`, reboot, then `docker compose up` the Judge0 services                                    | ~$5/mo or a spare box; no rate limits; full control |
| **Hosted Judge0 CE** (fastest for local dev)       | Point `JUDGE0_BASE_URL` at `https://ce.judge0.com` or Judge0 CE on RapidAPI; set the matching auth header                                                                              | Free tier is rate-limited (~50/day)                 |
| **Force cgroup v1 on Windows**                     | `~/.wslconfig` → `kernelCommandLine = systemd.unified_cgroup_hierarchy=0`, `wsl --shutdown`, restart Docker Desktop, verify `docker run --rm alpine ls /sys/fs/cgroup` shows `memory/` | Often refused by recent Docker Desktop              |

The `GET /languages` endpoint works regardless of the sandbox, so `ExecutionService` and its
tests are fully exercisable now; only true end-to-end execution needs a working instance.

---

## 7. Worked example — a coding practice item with 6 test cases

**Item:** "Read two space-separated integers from stdin and print their sum."

`language: "python"`, `sourceCode`:

```python
a, b = map(int, input().split())
print(a + b)
```

`testCases`:

| #   | name          | stdin             | expectedOutput |
| --- | ------------- | ----------------- | -------------- |
| 1   | example       | `3 4`             | `7`            |
| 2   | zeros         | `0 0`             | `0`            |
| 3   | negatives     | `-5 2`            | `-3`           |
| 4   | large         | `1000000 2000000` | `3000000`      |
| 5   | both-negative | `-10 -20`         | `-30`          |
| 6   | identity      | `42 0`            | `42`           |

### Try it against a working Judge0 (curl)

```bash
JUDGE0=http://localhost:2358          # or your VM / hosted URL
TOKEN=topsprep-local-judge0-token

curl -s -X POST "$JUDGE0/submissions/batch?base64_encoded=false" \
  -H "Content-Type: application/json" -H "X-Auth-Token: $TOKEN" \
  -d '{"submissions":[
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"3 4","expected_output":"7"},
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"0 0","expected_output":"0"},
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"-5 2","expected_output":"-3"},
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"1000000 2000000","expected_output":"3000000"},
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"-10 -20","expected_output":"-30"},
    {"language_id":71,"source_code":"a,b=map(int,input().split())\nprint(a+b)","stdin":"42 0","expected_output":"42"}
  ]}'
# -> [{"token":"..."}, ... x6]

curl -s "$JUDGE0/submissions/batch?base64_encoded=false&tokens=T1,T2,T3,T4,T5,T6&fields=status,stdout" \
  -H "X-Auth-Token: $TOKEN"
# every entry -> status.id 3 "Accepted"  => ExecutionService verdict "passed", passedCount 6
```

Swap test 4's `expectedOutput` to `9999999` and that entry comes back `status.id 4 "Wrong
Answer"` → verdict `failed`, `passedCount 5`.
