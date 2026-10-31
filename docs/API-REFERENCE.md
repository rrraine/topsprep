# API Reference — Student and Admin

**Who this is for:** anyone on the team calling or changing the backend (`apps/api`).
**Last checked:** 2026-10-31, against `feat/rebrand-backend-plumb` (`09a02a7`), read from the
controllers and DTOs themselves.

This is the full list of routes the API serves today, split by the app that calls them. For the
_why_ behind each dashboard endpoint (and what's deferred), see
[`API-ENDPOINTS.md`](API-ENDPOINTS.md). For the database behind these routes, see
[`SCHEMA-REFERENCE.md`](SCHEMA-REFERENCE.md).

---

## 1. The basics

| What               | Value                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------- |
| Base URL (dev)     | `http://localhost:3333`                                                                 |
| Prefix             | Every route below is under `/api/v1` (e.g. `/api/v1/student/library`)                   |
| Not prefixed       | `GET /` and `GET /health` (plain liveness checks)                                       |
| Sign-in            | `Authorization: Bearer <accessToken>`, from `POST /auth/login` or `POST /auth/register` |
| Refresh            | httpOnly `refreshToken` cookie, read only by `POST /auth/refresh`                       |
| Roles              | `STUDENT` and `ADMIN`. `/student/*` needs `STUDENT`; `/admin/*` needs `ADMIN`           |
| Validation         | Unknown body fields are stripped; a bad field is a `400` naming it                      |
| Default rate limit | 60 requests per minute per IP; tighter limits per route are listed below                |
| Response types     | Named after the TypeScript interfaces in `packages/types` (`@topsprep/types`)           |

**Common errors:** `400` bad input · `401` missing, expired or revoked token · `403` wrong role ·
`404` not found or not yours · `409` conflict (e.g. email taken) · `429` rate limited. Raw
database errors are never returned; they're mapped by `PrismaExceptionFilter`.

### Swagger (development only)

Start the API (see [Running it locally with Docker](#running-it-locally-with-docker)), then open
`http://localhost:3333` plus one of:

| Page                                                             | What it shows                             |
| ---------------------------------------------------------------- | ----------------------------------------- |
| `/api/docs`                                                      | One page with a picker for both documents |
| `/api/docs/student`                                              | **Student API**: `/auth` + `/student`     |
| `/api/docs/admin`                                                | **Admin API**: `/auth` + `/admin`         |
| `/api/docs/student/openapi.json`, `/api/docs/admin/openapi.json` | Raw OpenAPI JSON (for Postman, codegen)   |

To try a guarded route: run `POST /auth/login` in the page, copy `accessToken`, press
**Authorize**, and paste it. Swagger is never served when `NODE_ENV=production`.

Request bodies are fully described in Swagger (generated from the DTOs). Response bodies show as
`object`, because they're TypeScript interfaces with no runtime shape. Each route names its
interface, and §5 below lists their fields.

### Running it locally with Docker

The API won't start without **Redis**, and it needs a **Postgres** database. Both run in Docker
from `infra/docker-compose.yml`. Use the local Postgres to try things out: the `.env` you were
given may point at the team's shared Neon database, and requests in Swagger write real rows.

1. **Start Docker Desktop**, then start only Postgres and Redis:

   ```bash
   docker compose -f infra/docker-compose.yml up -d postgres redis
   docker compose -f infra/docker-compose.yml ps   # both should say "healthy"
   ```

   Skip the Judge0 services on macOS/Windows: they can't run code on Docker Desktop
   (`docs/instructions/CODE-EXECUTION-JUDGE0.md`). Only `POST /student/practice/run-code` needs
   them.

2. **Point the root `.env` at the containers.** These are the defaults in `.env.example`:

   ```bash
   DATABASE_URL="postgresql://topsprep:topsprep@localhost:5432/topsprep_dev"
   DIRECT_URL="postgresql://topsprep:topsprep@localhost:5432/topsprep_dev"
   REDIS_URL="redis://localhost:6379"
   NODE_ENV="development"   # Swagger is off when this is "production"
   ```

   Keep your Neon values commented out so you can switch back.

3. **Create the tables and load the syllabus** (local database only):

   ```bash
   pnpm --filter @topsprep/db migrate:deploy
   pnpm --filter @topsprep/db seed
   ```

4. **Start the API and open Swagger:**

   ```bash
   turbo run dev --filter=api
   # then open http://localhost:3333/api/docs
   ```

5. **Get accounts.** The seed creates no users. Register a student with `POST /auth/register` in
   the Student document. For the Admin document, register a second account, then run
   `pnpm --filter @topsprep/db studio`, open `User` and change its `role` to `ADMIN`. Sign in
   again so the new role is in your token.

6. **When you're done:**

   ```bash
   docker compose -f infra/docker-compose.yml stop      # keeps your data
   docker compose -f infra/docker-compose.yml down -v   # deletes the local database too
   ```

**If something fails:** `ECONNREFUSED 127.0.0.1:6379` means Redis isn't running (step 1).
`port is already allocated` means something else is using 5432 or 6379; stop it or change the
port on the left of `ports:` in the compose file and in `.env`. For a full Postgres walkthrough,
see `docs/instructions/DOCKER-POSTGRES-SETUP.md`.

### At a glance

| Group                 | Routes | Called by              |
| --------------------- | -----: | ---------------------- |
| Auth (shared)         |     13 | Student app, Admin app |
| Student               |     36 | Student app            |
| Admin                 |     14 | Admin app              |
| Root (`/`, `/health`) |      2 | Monitoring only        |
| **Total**             | **65** |                        |

In the tables below, **Used** marks whether the app actually calls the route today:
✅ yes · ➖ no caller found.

---

## 2. Auth — shared by both apps (`/auth`)

Public by design (a user's role isn't known before sign-in). Every route is rate limited per IP;
the ones that take an email are also limited per account.

| Method | Path                    | What it does                                                                 | Body                      | Returns           | Auth   | Limit           | Used       |
| ------ | ----------------------- | ---------------------------------------------------------------------------- | ------------------------- | ----------------- | ------ | --------------- | ---------- |
| GET    | `/auth/status`          | Module health check                                                          | —                         | status object     | none   | default         | ➖         |
| POST   | `/auth/register`        | Create a **Student** account and sign in (role is never taken from the body) | `RegisterDto`             | `AuthSession` 201 | none   | 5/15 min + acct | Student ✅ |
| POST   | `/auth/login`           | Sign in with email and password                                              | `LoginDto`                | `AuthSession`     | none   | 5/15 min + acct | Both ✅    |
| POST   | `/auth/refresh`         | New access token + new refresh cookie; the old refresh token is revoked      | — (cookie)                | `AuthSession`     | cookie | 5/15 min        | Both ✅    |
| POST   | `/auth/logout`          | Revoke this session. `?scope=all` ends every session on every device         | —                         | 204               | bearer | default         | Both ✅    |
| PATCH  | `/auth/profile`         | Update first name, last name or email (all optional)                         | `UpdateProfileDto`        | `SafeUser`        | bearer | 10/15 min       | Student ✅ |
| POST   | `/auth/change-password` | Check the current password, revoke old sessions, issue a new one             | `ChangePasswordDto`       | `AuthSession`     | bearer | 5/15 min        | Both ✅    |
| DELETE | `/auth/account`         | Anonymize own account (history kept)                                         | `DeleteAccountDto`        | 204               | bearer | 5/15 min        | Student ✅ |
| POST   | `/auth/forgot-password` | Email a reset link. Same reply whether or not the email exists               | `RequestPasswordResetDto` | `{ message }`     | none   | 5/15 min + acct | Both ✅    |
| POST   | `/auth/reset-password`  | Set a new password from the emailed token (doesn't sign in)                  | `ResetPasswordDto`        | `{ message }`     | none   | 10/15 min       | Both ✅    |
| GET    | `/auth/google`          | Redirect to Google's consent screen (open in the browser, not "Try it out")  | —                         | 302               | none   | 5/15 min        | Student ✅ |
| GET    | `/auth/google/callback` | Google redirects here; redirects on to the Student app with a one-time code  | —                         | 302               | none   | 5/15 min        | Student ✅ |
| POST   | `/auth/google/exchange` | Swap the one-time code for a session                                         | `ExchangeGoogleCodeDto`   | `AuthSession`     | none   | 5/15 min        | Student ✅ |

**Request bodies**

| DTO                       | Fields                                                                       |
| ------------------------- | ---------------------------------------------------------------------------- |
| `RegisterDto`             | `email`, `password` (complexity rule), `firstName` (≤100), `lastName` (≤100) |
| `LoginDto`                | `email`, `password` (no complexity rule, so older passwords still work)      |
| `UpdateProfileDto`        | `firstName?`, `lastName?`, `email?`                                          |
| `ChangePasswordDto`       | `currentPassword`, `newPassword` (complexity rule)                           |
| `DeleteAccountDto`        | `currentPassword?` (required for password accounts, ignored for Google-only) |
| `RequestPasswordResetDto` | `email`                                                                      |
| `ResetPasswordDto`        | `token` (20–128 chars), `newPassword` (complexity rule)                      |
| `ExchangeGoogleCodeDto`   | `code` (≤128)                                                                |

---

## 3. Student API (`/student`) — Student app

Every route needs a bearer token with role `STUDENT`, except `GET /student/status`. A student only
ever sees their own data. No route compares a student with other students (design rule #1).

### Status, notifications, account

| Method | Path                                 | What it does                                                   | Body                               | Returns                                  | Used |
| ------ | ------------------------------------ | -------------------------------------------------------------- | ---------------------------------- | ---------------------------------------- | ---- |
| GET    | `/student/status`                    | Module health check (public)                                   | —                                  | `{ module, ready, authModuleReachable }` | ➖   |
| GET    | `/student/notifications/overview`    | Bell list. Also refreshes notifications, at most once a minute | —                                  | `NotificationsOverview`                  | ✅   |
| POST   | `/student/notifications/read-all`    | Mark all as read                                               | —                                  | 204                                      | ✅   |
| PATCH  | `/student/notifications/:id/read`    | Mark one as read                                               | —                                  | 204                                      | ✅   |
| GET    | `/student/notifications/preferences` | Notification settings                                          | —                                  | `StudentNotificationPreferences`         | ✅   |
| PUT    | `/student/notifications/preferences` | Replace every notification setting                             | `UpdateNotificationPreferencesDto` | `StudentNotificationPreferences`         | ✅   |
| POST   | `/student/report-problem`            | Report a problem (stored only, no triage)                      | `SubmitProblemReportDto`           | 204                                      | ✅   |
| GET    | `/student/profile/overview`          | Profile page                                                   | —                                  | `StudentProfileOverview`                 | ✅   |
| PATCH  | `/student/profile/exam-goal`         | Set target exam date and/or goal level                         | `UpdateExamGoalDto`                | 204                                      | ✅   |

### Dashboard, study plan, library, progress

| Method | Path                              | What it does                                                           | Returns                    | Used |
| ------ | --------------------------------- | ---------------------------------------------------------------------- | -------------------------- | ---- |
| GET    | `/student/dashboard/overview`     | Dashboard cards (goal, mission, week, countdown, streak, M1–M4)        | `StudentDashboardOverview` | ✅   |
| GET    | `/student/study-plan/overview`    | AI-Guided Study Roadmap (ranking is DB-only; AI reason line is cached) | `StudyPlanOverview`        | ✅   |
| GET    | `/student/library`                | Syllabus tree with the student's own results per question              | `LibraryOverview`          | ✅   |
| GET    | `/student/progress/knowledge-map` | Mastery per domain → section → topic                                   | `KnowledgeMapOverview`     | ✅   |
| GET    | `/student/progress/radar`         | Study Profile Radar: now vs. own baseline and last week                | `StudyProfileRadar`        | ✅   |
| GET    | `/student/practice/overview`      | Recent sessions + whether Zen Mode is recommended                      | `PracticeAreaOverview`     | ✅   |

### Diagnostic (placement test)

| Method | Path                                                  | What it does                                                                  | Body                           | Returns                    | Used |
| ------ | ----------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------ | -------------------------- | ---- |
| GET    | `/student/practice/diagnostic-items`                  | A fresh, stratified MCQ sample, answer keys stripped                          | —                              | `StudentPracticeItem[]`    | ✅   |
| POST   | `/student/practice/sessions/:id/diagnostic-responses` | Grade answers on the server, store the mastery baseline, complete the session | `SubmitDiagnosticResponsesDto` | `DiagnosticBaselineResult` | ✅   |

Flow: `POST /practice/sessions` with `mode: "DIAGNOSTIC"` → `GET /practice/diagnostic-items` →
`POST /practice/sessions/:id/diagnostic-responses`. There's no separate `complete` call.

### Practice sessions (Study Area, Zen, Targeted)

| Method | Path                                            | What it does                                                                            | Body                        | Returns                   | Limit     | Used |
| ------ | ----------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------- | ------------------------- | --------- | ---- |
| POST   | `/student/practice/sessions`                    | Start a session. `topicId` = Study Area only; `config` = Targeted only                  | `StartPracticeSessionDto`   | `{ id, startedAt }` 201   | default   | ✅   |
| GET    | `/student/practice/sessions/:id`                | Session header and resume state                                                         | —                           | `PracticeSessionSummary`  | default   | ✅   |
| POST   | `/student/practice/sessions/:id/next-items`     | Next adaptive items (POST only because the exclusion list can be long; changes nothing) | `NextPracticeItemsDto`      | `NextPracticeItemsResult` | default   | ✅   |
| POST   | `/student/practice/sessions/:id/responses`      | Submit an answer. Graded on the server, then folded into mastery                        | `SubmitPracticeResponseDto` | `PracticeResponseResult`  | 120/5 min | ✅   |
| POST   | `/student/practice/sessions/:id/reveal`         | Reveal an answer. Counts as a miss                                                      | `RevealPracticeItemDto`     | `PracticeResponseResult`  | default   | ✅   |
| POST   | `/student/practice/sessions/:id/complete`       | Complete the session                                                                    | —                           | 204                       | default   | ✅   |
| GET    | `/student/practice/sessions/:id/results`        | Results page (not for Mock Exam)                                                        | —                           | `SessionResult`           | default   | ✅   |
| GET    | `/student/practice/sessions/:id/results/:index` | One question from the results, read-only                                                | —                           | `SessionResultItemDetail` | default   | ✅   |
| GET    | `/student/practice/items/:id`                   | One published item, answer keys stripped                                                | —                           | `StudentPracticeItem`     | default   | ➖   |

### Code runner and AI explanation (demo endpoints)

Both still accept the question/test cases from the client. The planned version loads them from the
Content Bank by item id instead.

| Method | Path                             | What it does                                                       | Body             | Returns                                                                                 | Limit                  | Used |
| ------ | -------------------------------- | ------------------------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------- | ---------------------- | ---- |
| POST   | `/student/practice/run-code`     | Run code on Judge0 against up to 25 test cases                     | `RunCodeDto`     | `CodeExecutionResult`, or `MockExamRunResult` (no verdicts) when `context: "mock-exam"` | per-account cooldown   | ✅   |
| POST   | `/student/practice/explain-item` | AI explanation of the student's answer. Never fails on an AI error | `ExplainItemDto` | `ExplanationResult`                                                                     | 30/5 min + per-account | ✅   |

### Mock Exam

One attempt per Mon–Sun week (Asia/Manila), 75 items. **No route returns correctness before
submission** (design rule #5).

| Method | Path                                              | What it does                                             | Body                    | Returns                   | Limit   | Used |
| ------ | ------------------------------------------------- | -------------------------------------------------------- | ----------------------- | ------------------------- | ------- | ---- |
| GET    | `/student/mock-exam/eligibility`                  | Available, in progress, used this week, or too few items | —                       | `MockExamEligibility`     | default | ✅   |
| POST   | `/student/mock-exam/attempts`                     | Start (or resume) this week's attempt                    | `StartMockExamDto`      | `StartMockExamResult` 201 | default | ✅   |
| GET    | `/student/mock-exam/attempts/:id`                 | Questions, saved answers, flags                          | —                       | `MockExamAttempt`         | default | ✅   |
| PUT    | `/student/mock-exam/attempts/:id/answers/:itemId` | Autosave one answer                                      | `SaveMockExamAnswerDto` | 204                       | default | ✅   |
| PUT    | `/student/mock-exam/attempts/:id/flags/:itemId`   | Flag or unflag one question                              | `FlagMockExamItemDto`   | 204                       | default | ✅   |
| POST   | `/student/mock-exam/attempts/:id/submit`          | Submit and grade (slow: AI + Judge0)                     | —                       | `SubmitMockExamResult`    | 5/5 min | ✅   |
| GET    | `/student/mock-exam/attempts/:id/result`          | Result after submission                                  | —                       | `MockExamResult`          | default | ✅   |
| GET    | `/student/mock-exam/history`                      | Past attempts and the latest score card                  | —                       | `MockExamHistoryOverview` | default | ✅   |

### Student request bodies

| DTO                                | Fields                                                                                                                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UpdateNotificationPreferencesDto` | `studyReminders`, `weeklyProgressReport`, `newQuestionSets` (booleans), `reminderTime` (`"HH:mm"`), `reminderDays` (0=Mon … 6=Sun, ≤7)                                        |
| `SubmitProblemReportDto`           | `type` (`bug` · `wrong-answer` · `content-issue` · `account` · `other`), `page` (≤100), `description` (≤2000)                                                                 |
| `UpdateExamGoalDto`                | `targetExamDate?` (ISO date, or `null` = "not decided"), `goalLevel?` (1–5)                                                                                                   |
| `StartPracticeSessionDto`          | `mode` (`DIAGNOSTIC` · `STUDY_AREA` · `ZEN` · `MOCK_EXAM` · `TARGETED`), `topicId?` (uuid), `config?` (`PracticeConfigDto`)                                                   |
| `PracticeConfigDto`                | `domain` (e.g. `M1`, display only), `subtopicIds` (uuid[], ≥1), `types` (item types, `[]` = all), `count` (1–500), `timeLimitMin` (0·5·10·20·30·60), `check` (`each` · `end`) |
| `SubmitDiagnosticResponsesDto`     | `responses`: `[{ itemId, optionId }]`, ≥1, in the order answered                                                                                                              |
| `NextPracticeItemsDto`             | `count` (1–10), `servedItemIds?` (uuid[], ≤100)                                                                                                                               |
| `SubmitPracticeResponseDto`        | `itemId`, `answer` (a `PracticeItemAnswer`; checked against the item's type on the server)                                                                                    |
| `RevealPracticeItemDto`            | `itemId`                                                                                                                                                                      |
| `RunCodeDto`                       | `language` (Judge0 slug), `sourceCode` (≤100k), `testCases`: `[{ stdin, expectedOutput, name? }]` (1–25), `context?` (`practice` · `mock-exam`)                               |
| `ExplainItemDto`                   | `itemId`, `itemType`, `question`, `correctAnswer?`, `studentAnswer` (texts ≤4000)                                                                                             |
| `StartMockExamDto`                 | `confirmed` (must be `true`)                                                                                                                                                  |
| `SaveMockExamAnswerDto`            | `value` (≤90k chars: option id, text, draw.io XML or code), `language?` (`python` · `java` · `c` · `cpp` · `javascript`)                                                      |
| `FlagMockExamItemDto`              | `flagged` (boolean)                                                                                                                                                           |

`PracticeItemAnswer` (the `answer` above) is one of:
`{ type: "multiple-choice", selectedOptionId }` · `{ type: "short-answer", answers: string[] }` ·
`{ type: "description", text }` · `{ type: "critical-thinking", text }` ·
`{ type: "performance", subtype: "CODING", language, sourceCode }` ·
`{ type: "performance", subtype: "CASE_ANALYSIS", text }` ·
`{ type: "performance", subtype: "UML_DIAGRAM", diagramXml }`.

---

## 4. Admin API (`/admin`) — Admin app

Every route needs a bearer token with role `ADMIN`, except `GET /admin/status`.

| Method | Path                               | What it does                                                              | Body / query                      | Returns                      | Used |
| ------ | ---------------------------------- | ------------------------------------------------------------------------- | --------------------------------- | ---------------------------- | ---- |
| GET    | `/admin/status`                    | Module health check (public)                                              | —                                 | status object                | ➖   |
| GET    | `/admin/dashboard/overview`        | KPIs, growth and session charts, content distribution, recent activity    | —                                 | `AdminDashboardOverview`     | ✅   |
| GET    | `/admin/notifications/overview`    | Bell list (platform events), refreshed at most once a minute              | —                                 | `NotificationsOverview`      | ✅   |
| POST   | `/admin/notifications/read-all`    | Mark all as read                                                          | —                                 | 204                          | ✅   |
| PATCH  | `/admin/notifications/:id/read`    | Mark one as read                                                          | —                                 | 204                          | ✅   |
| GET    | `/admin/content-bank/items`        | List items, filtered and paginated                                        | `ListContentBankItemsDto` (query) | `ContentBankListResponse`    | ✅   |
| POST   | `/admin/content-bank/items`        | Create an item. `published` → live item; `draft`/`under-review` → a draft | `CreateContentBankItemDto`        | 201, no body                 | ✅   |
| GET    | `/admin/content-bank/taxonomy`     | Domain → section → subsection → topic → subtopic, for the authoring form  | —                                 | `SyllabusTaxonomyDomain[]`   | ✅   |
| GET    | `/admin/profile`                   | Own profile (always the signed-in admin)                                  | —                                 | `AdminProfileOverview`       | ✅   |
| PATCH  | `/admin/profile`                   | Update own name or email (password: `POST /auth/change-password`)         | `UpdateAdminProfileDto`           | 204                          | ✅   |
| GET    | `/admin/users`                     | List users, paginated, email search                                       | `ListUsersDto` (query)            | `UserManagementListResponse` | ✅   |
| POST   | `/admin/users`                     | Create a Student or Admin account                                         | `CreateUserDto`                   | 201, no body                 | ✅   |
| GET    | `/admin/users/:id`                 | One user's profile and study data                                         | —                                 | `UserProfileDetail`          | ✅   |
| POST   | `/admin/users/:id/revoke-sessions` | End every session the user holds, on every device                         | —                                 | 204                          | ➖   |

### Admin request bodies and queries

| DTO                        | Fields                                                                                                                                                                                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ListContentBankItemsDto`  | `page` (≥1, default 1), `pageSize` (1–100, default 20), `topic?`, `type?`, `difficulty?` (`easy` · `medium` · `hard`), `status?` (`published` · `draft` · `under-review`)                                                                                   |
| `CreateContentBankItemDto` | `question`, `topic`, `topicId?`, `subtopicId?`, `type`, `difficulty`, `status`, `explanation`, plus the content for its type: `options` + `correctAnswer` (MCQ, ≤6 options), `shortAnswer`, `description` (`{ scenario?, leniencyLevel }`) or `performance` |
| `UpdateAdminProfileDto`    | `firstName?`, `lastName?`, `email?`                                                                                                                                                                                                                         |
| `ListUsersDto`             | `page` (default 1), `pageSize` (1–100, default 20), `search?` (matches email)                                                                                                                                                                               |
| `CreateUserDto`            | `role` (`student` · `admin`), `firstName`, `lastName`, `email`, `password` (complexity rule), `studentId?`, `yearLevel?`, `program?` (these three are accepted but **not stored**: `User` has no columns for them yet)                                      |

Item types everywhere: `multiple-choice` · `short-answer` · `description` · `critical-thinking` ·
`performance`.

---

## 5. Response types (from `@topsprep/types`)

Top-level fields only. Open `packages/types/src/interfaces/` for nested shapes.

### Shared

| Type                    | Fields                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `AuthSession`           | `user: SafeUser`, `accessToken`                                                                                            |
| `SafeUser`              | `id`, `email`, `firstName`, `lastName`, `role`, `targetExamDate`, `goalLevel`, `createdAt`, `updatedAt` (never a password) |
| `NotificationsOverview` | `items[]`: `{ id, title, description, timestampLabel, isRead, icon, href, occurredAt }`                                    |

### Student

| Type                             | Fields                                                                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StudentDashboardOverview`       | `daysUntilExam`, `goal`, `mission`, `weeklyProgress`, `countdown`, `streak`, `competencyProfile` (M1–M4)                                                                          |
| `StudentProfileOverview`         | `identity`, `program`, `university`, `stats` (streak, sessions, member since), `examGoal`                                                                                         |
| `StudentNotificationPreferences` | `studyReminders`, `weeklyProgressReport`, `newQuestionSets`, `reminderTime`, `reminderDays`                                                                                       |
| `StudyPlanOverview`              | `priority`, `moduleSummaries`, `topics`, `totalQuestions`, `totalPoints`, `todayQueue`, `weekdayLessonCount`, `weeklyFocus`                                                       |
| `LibraryOverview`                | `domains[]` → `sections[]` → `subtopics[]` → `questions[]` (with `lastResult`)                                                                                                    |
| `KnowledgeMapOverview`           | `targetPercent`, `overallPercent`, `practicedTopicCount`, `totalTopicCount`, `lastUpdatedAt`, `areas[]` → `sections[]` → `topics[]`                                               |
| `StudyProfileRadar`              | `targetPercent`, `hasData`, `baselineLabel`, `baselineCapturedAt`, `lastWeekCapturedAt`, `axes[]` (`current`, `baseline`, `lastWeek`)                                             |
| `PracticeAreaOverview`           | `recentSessions[]`, `isZenModeRecommended`                                                                                                                                        |
| `StudentPracticeItem`            | `id`, `topicId`, `topicName`, `difficulty`, `question`, `context`, `maxPoints`, `referenceLessonUrl`, `content` (no answer key)                                                   |
| `DiagnosticBaselineResult`       | `topics[]`: `{ topicId, topicCode, topicName, domainCode, estimate, observationCount }`                                                                                           |
| `PracticeSessionSummary`         | `id`, `mode`, `status`, `topicId`, `topicName`, `sessionNumber`, `answeredItemIds`                                                                                                |
| `NextPracticeItemsResult`        | `items: StudentPracticeItem[]`, `exhausted`                                                                                                                                       |
| `PracticeResponseResult`         | `grading` (points, method, rubric, test cases, feedback), `reveal` (correct option / accepted answers / model answer), `explanation`, `mastery`                                   |
| `SessionResult`                  | `id`, `title`, `mode`, `items[]` (per-question result), `domainDeltas[]` (mastery from → to)                                                                                      |
| `SessionResultItemDetail`        | `index`, `item`, `submittedAnswer`, `result`                                                                                                                                      |
| `CodeExecutionResult`            | `verdict`, `passedCount`, `totalCount`, `compileOutput`, `testCaseResults[]`                                                                                                      |
| `MockExamRunResult`              | `ran`, `queued`, `compileOutput`, `cases[]` (stdout/stderr only, no pass/fail)                                                                                                    |
| `ExplanationResult`              | `succeeded`, `explanation`                                                                                                                                                        |
| `MockExamEligibility`            | `availability`, `inProgressAttemptId`, `nextAvailableAt`, `lastResultAttemptId`, `structure`                                                                                      |
| `StartMockExamResult`            | `attemptId`, `resumed`                                                                                                                                                            |
| `MockExamAttempt`                | `id`, `meta` (title, duration, `endsAt`), `questions[]`, `answers` (by question id), `flaggedQuestionIds`                                                                         |
| `SubmitMockExamResult`           | `submittedAt`                                                                                                                                                                     |
| `MockExamResult`                 | `attemptId`, `title`, `submittedAt`, `elapsedSeconds`, `scorePercent`, `projectedScore` (0–1000), `readinessLevel` (1–5), `readinessLabel`, counts, `competencies[]`, `narrative` |
| `MockExamHistoryOverview`        | `history[]`, `latest` (score card), `biggestGainTopic`, `bySectionChange`                                                                                                         |

### Admin

| Type                         | Fields                                                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AdminDashboardOverview`     | `kpis[]`, `userGrowth[]`, `weeklySessions[]`, `contentDistribution[]`, `recentActivity[]`, `quickStats[]`                                                           |
| `ContentBankListResponse`    | `items[]`: `{ id, question, context?, topic, type, performanceSubtype?, difficulty, status, lastUpdated }`, `total`                                                 |
| `SyllabusTaxonomyDomain`     | `id`, `name`, `sections[]` → `subsections[]` → `topics[]` → `subtopics[]`                                                                                           |
| `AdminProfileOverview`       | `account`, `accountDetails`, `security` (2FA flag, active sessions), `notificationPreferences[]`                                                                    |
| `UserManagementListResponse` | `users[]`: `{ id, name, email, program, year, level, isRecentlyActive, lastActiveLabel }`, `total`, `stats`                                                         |
| `UserProfileDetail`          | `header`, `stats`, `domainScores`, `strengths`, `focusAreas`, `scoreTrajectory`, `scoreHistory`, `roadmapProgress`, `studyInfo`, `recentSessions`, `weeklyActivity` |

---

## 6. Gaps found while writing this

Listed so they get a ticket, not fixed here.

1. **The Admin app calls three routes that don't exist.** `apps/admin/lib/profile-api.ts` sends
   `PATCH /admin/profile/security` (2FA toggle), `DELETE /admin/profile/sessions/:id` (revoke one
   session) and `PUT /admin/profile/notifications` (preferences). The backend has none of them,
   so each returns `404`.
2. **Creating a Critical Thinking item always fails.** `CreateContentBankItemDto` has no
   `criticalThinking` or `context` field, though `CreateContentBankItemInput` does. The global
   pipe strips unknown fields, so `criticalThinking` never arrives and
   `ContentBankService.createItem` throws "Critical-thinking items need criticalThinking
   content". `context` is always saved as `null` for the same reason.
3. **No reviewer role or Review Queue routes yet.** `Role` is only `STUDENT`/`ADMIN`. Drafts
   can be created (`status: "draft"` or `"under-review"`), but nothing approves or rejects them.
   The Admin reviewer UI and the Content Bank view/status/delete/import routes live on
   `feat/lquezada/admin-reviewer-ui`, not this branch.
4. **Routes with no caller:** `GET /student/practice/items/:id` and
   `POST /admin/users/:id/revoke-sessions` (no button in the Admin app yet).
5. **Demo endpoints trust the client:** `run-code` and `explain-item` take the test cases or
   question text from the request body rather than loading the item.
6. **`GET /health`'s module list is stale.** It lists 6 modules, but `ai-gateway`, `execution`,
   `mock-exam`, `notifications` and `support` are loaded too.
7. **Stale wording shows up in Swagger:** `PracticeConfigDto.domain`'s comment still says
   `Area.code` after the Area → Domain rename.
8. **`API-ENDPOINTS.md` and `DATA-MODEL.md` predate the rename.** Both still describe
   `CompetencyDomain`/`SyllabusTopic`. `DATA-MODEL.md` also says refresh tokens live in
   PostgreSQL. They don't: they're stateless JWTs, revoked through Redis
   (`TokenRevocationService`).
