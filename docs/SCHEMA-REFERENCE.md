# Database Schema Reference

**Who this is for:** anyone on the team reading or changing the database.
**Last checked:** 2026-10-31, against `feat/rebrand-backend-plumb` (`09a02a7`), read from
`packages/db/schema.prisma` and `packages/db/migrations/` (latest:
`20261031050000_remove_competency_domain`).

This is what the database _is_ today. For _why_ it's shaped this way (the D1–D4 decisions,
deferred questions), see [`DATA-MODEL.md`](DATA-MODEL.md). For the routes that read and write
these tables, see [`API-REFERENCE.md`](API-REFERENCE.md).

---

## 1. The basics

| What       | Value                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| Database   | PostgreSQL (`citext` extension enabled)                                                                     |
| ORM        | Prisma **7.10.0**, through `@prisma/adapter-pg`. Client is generated into `packages/db/generated/`          |
| Size       | **19 tables**, **8 enums**, **23 migrations**                                                               |
| IDs        | `uuid(7)` (time-ordered) everywhere, except `domains` and `description_grading_configs` (autoincrement int) |
| Naming     | Prisma models are PascalCase/camelCase; tables and columns are `snake_case` via `@@map`/`@map`              |
| Timestamps | `timestamptz(3)`. `created_at` defaults to `now()`; `updated_at` is set by Prisma                           |
| Changes    | Only through `prisma migrate dev` / `migrate deploy`. Never hand-edit SQL or `db push`                      |
| Shared DB  | `.env` points at the team's shared Neon database. Rehearse migrations on a local DB first                   |

---

## 2. Map of the tables

```mermaid
erDiagram
  User ||--o{ PracticeSession : "starts"
  User ||--o{ ItemResponse : "answers"
  User ||--o{ MasteryEstimate : "has"
  User ||--o{ MasterySnapshot : "has"
  User ||--o{ Notification : "receives"
  User ||--o| StudentNotificationPreference : "sets"
  User ||--o{ ReportedProblem : "reports"
  User |o--o{ PracticeItem : "authors"
  User |o--o{ ItemDraft : "submits / reviews"

  Domain ||--o{ Section : ""
  Section ||--o{ Subsection : ""
  Subsection ||--o{ Topic : ""
  Topic ||--o{ Subtopic : ""

  Topic ||--o{ PracticeItem : "categorizes"
  Topic ||--o{ ItemDraft : "categorizes"
  Topic |o--o{ PracticeSession : "Study Area scope"
  Topic ||--o{ MasteryEstimate : ""
  Topic ||--o{ MasterySnapshot : ""
  Subtopic |o--o{ PracticeItem : "label"
  Subtopic |o--o{ ItemDraft : "label"

  ItemDraft |o--o| PracticeItem : "promoted to"
  PracticeItem ||--o| ItemExplanation : "AI cache"
  PracticeItem ||--o{ ItemResponse : ""
  PracticeItem ||--o{ MockExamItem : ""

  PracticeSession ||--o{ ItemResponse : ""
  PracticeSession |o--o{ MasterySnapshot : ""
  PracticeSession ||--o{ MockExamItem : "75-item paper"
  PracticeSession ||--o| MockExamReport : ""
```

`DescriptionGradingConfig` stands alone (a single row of grading bands, no relations).

### Which module owns which tables

| Module (`apps/api/src/`)  | Tables                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`                   | `users`                                                                                                                           |
| `content-bank/`           | `domains`, `sections`, `subsections`, `topics`, `subtopics`, `practice_items`, `item_explanations`, `description_grading_configs` |
| `review-queue/` (planned) | `item_drafts`                                                                                                                     |
| `progress-sync/`          | `practice_sessions`, `item_responses`, `mastery_estimates`, `mastery_snapshots`                                                   |
| `mock-exam/`              | `mock_exam_items`, `mock_exam_reports`                                                                                            |
| `notifications/`          | `notifications`, `student_notification_preferences`                                                                               |
| `support/`                | `reported_problems`                                                                                                               |

---

## 3. Tables

Legend: **?** = nullable · **PK** primary key · **FK** foreign key · **U** unique.

### 3.1 Identity

#### `users` — `User`

| Column                     | Type          | Notes                                                                                       |
| -------------------------- | ------------- | ------------------------------------------------------------------------------------------- |
| `id`                       | uuid PK       |                                                                                             |
| `email`                    | citext U      | Case-insensitive, so `A@x.com` and `a@x.com` can't both register                            |
| `password`                 | text ?        | bcrypt hash. Null for Google-only accounts. Never selected (`userSafeSelect`)               |
| `google_id`                | text ? U      | Google OAuth subject                                                                        |
| `first_name`, `last_name`  | text ?        | Null until set                                                                              |
| `role`                     | `Role`        | Default `STUDENT`                                                                           |
| `email_verified_at`        | timestamptz ? |                                                                                             |
| `target_exam_date`         | date ?        | Onboarding step 1. Treated as 00:00 Asia/Manila                                             |
| `goal_level`               | smallint ?    | Onboarding step 2, TOPCIT level 1–5 (CHECK)                                                 |
| `created_at`, `updated_at` | timestamptz   |                                                                                             |
| `deleted_at`               | timestamptz ? | Set by "Delete account": personal fields are scrubbed and the row is kept. Login rejects it |

No refresh-token table: tokens are stateless JWTs, and revocation lives in Redis.

### 3.2 Syllabus (Domain → Section → Subsection → Topic → Subtopic)

Mirrors the official TOPCIT syllabus. Items, sessions and mastery attach at **Topic**.

| Table         | Columns                                                                                          | Notes                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `domains`     | `id` int PK (autoincrement), `code` U (e.g. `M1`), `name`                                        | Topmost level, 4 rows. Replaced `CompetencyDomain` + `Area` on 2026-10-31 |
| `sections`    | `id` PK, `domain_id` FK, `code` U (e.g. `1.2`), `name`, `display_order`                          |                                                                           |
| `subsections` | `id` PK, `section_id` FK, `code` U (e.g. `1.2.1`), `name`, `display_order`                       |                                                                           |
| `topics`      | `id` PK, `subsection_id` FK, `code` U (e.g. `1.2.1.1`), `name`, `reference_url`, `display_order` | `reference_url` links out to the official syllabus (design rule #4)       |
| `subtopics`   | `id` PK, `topic_id` FK, `code` U, `name`, `display_order`                                        | A descriptive label only. Nothing rolls up here                           |

### 3.3 Content Bank and Review Queue

#### `practice_items` — `PracticeItem` (published items only)

There's no status column: a row here is approved by definition. Unapproved content lives in
`item_drafts` (design rule #3).

| Column                     | Type         | Notes                                                                  |
| -------------------------- | ------------ | ---------------------------------------------------------------------- |
| `id`                       | uuid PK      |                                                                        |
| `question_code`            | text ? U     | Question bank ID (e.g. `M3-3.3.1.1-001`); null for hand-authored items |
| `topic_id`                 | uuid FK      | → `topics` (Restrict)                                                  |
| `subtopic_id`              | uuid ? FK    | → `subtopics` (Set null)                                               |
| `author_id`                | uuid ? FK    | → `users` (Set null)                                                   |
| `draft_id`                 | uuid ? FK U  | → `item_drafts` it was promoted from (Set null)                        |
| `type`                     | `ItemType`   |                                                                        |
| `difficulty`               | smallint     | 1–5 (CHECK)                                                            |
| `question`                 | text         | Prompt shown to the student                                            |
| `explanation`              | text         | Author's rationale; also the model answer for AI-graded types          |
| `context`                  | jsonb ?      | Block above the question (see §5)                                      |
| `content_data`             | jsonb        | Type-specific body and answer key (see §5)                             |
| `origin`                   | `ItemOrigin` | `HUMAN_AUTHORED` or `AI_DRAFTED`, so rule #3 is auditable              |
| `reference_lesson_url`     | text ?       | Overrides the topic's `reference_url`                                  |
| `created_at`, `updated_at` | timestamptz  |                                                                        |

Indexes: `(topic_id)`, `(type, difficulty)`.

#### `item_drafts` — `ItemDraft`

Same content columns as `practice_items` (`question_code` U, `topic_id`, `subtopic_id`, `type`,
`difficulty`, `question`, `explanation`, `context`, `content_data`, `origin`,
`reference_lesson_url`), plus the review lifecycle:

| Column            | Type           | Notes                                                                         |
| ----------------- | -------------- | ----------------------------------------------------------------------------- |
| `status`          | `ReviewStatus` | `PENDING` · `APPROVED` · `REJECTED`. Indexed                                  |
| `submitted_by_id` | uuid ? FK      | → `users` (Set null)                                                          |
| `reviewer_id`     | uuid ? FK      | → `users` (Set null). CHECK: can't be the submitter (a second admin approves) |
| `review_notes`    | text ?         |                                                                               |
| `submitted_at`    | timestamptz    | Default `now()`                                                               |
| `reviewed_at`     | timestamptz ?  |                                                                               |

Written by `POST /admin/content-bank/items` when the item isn't published:
`under-review` → `PENDING`, `draft` → `REJECTED` (there's no separate draft status). `published`
items skip this table and go straight to `practice_items`. `GET /admin/content-bank/items` lists
both tables together, leaving out `APPROVED` drafts (already listed as their promoted item).

#### `item_explanations` — `ItemExplanation`

AI explanation cache, one per item: `id`, `item_id` FK U (→ `practice_items`, Cascade),
`content`, `model` (which AI model wrote it), `generated_at`.

#### `description_grading_configs` — `DescriptionGradingConfig`

A single row. `id` int PK, `bands` jsonb: the `lenient` / `standard` / `strict` score bands
used to grade Descriptive and Critical Thinking answers. System-wide policy, not per item.

### 3.4 Practice and mastery

#### `practice_sessions` — `PracticeSession`

One table for every mode (decision D4). Some columns apply to one mode only, enforced by CHECKs.

| Column               | Type            | Applies to | Notes                                                         |
| -------------------- | --------------- | ---------- | ------------------------------------------------------------- |
| `id`                 | uuid PK         | all        |                                                               |
| `user_id`            | uuid FK         | all        | → `users` (Restrict)                                          |
| `mode`               | `SessionMode`   | all        |                                                               |
| `topic_id`           | uuid ? FK       | Study Area | → `topics` (Restrict)                                         |
| `status`             | `SessionStatus` | all        | Default `IN_PROGRESS`                                         |
| `time_limit_seconds` | int ?           | Mock Exam  |                                                               |
| `score_percent`      | decimal(5,2) ?  | Mock Exam  |                                                               |
| `config`             | jsonb ?         | Targeted   | The `PracticeConfig` it was started from                      |
| `started_at`         | timestamptz     | all        |                                                               |
| `completed_at`       | timestamptz ?   | all        | Set when status leaves `IN_PROGRESS`. Drives the Study Streak |

Indexes: `(user_id, completed_at)`, `(user_id, mode, started_at)`.

#### `item_responses` — `ItemResponse`

One row per submitted answer, in any mode.

| Column                  | Type           | Notes                                                                            |
| ----------------------- | -------------- | -------------------------------------------------------------------------------- |
| `id`                    | uuid PK        |                                                                                  |
| `session_id`            | uuid FK        | → `practice_sessions` (Cascade)                                                  |
| `user_id`               | uuid FK        | → `users` (Restrict). Copied from the session so mastery recompute scans by user |
| `item_id`               | uuid FK        | → `practice_items` (Restrict)                                                    |
| `is_correct`            | bool ?         | Null when grading couldn't finish (AI failure)                                   |
| `counts_toward_mastery` | bool           | True only for MCQ and Short Answer (the BKT model's evidence)                    |
| `response_payload`      | jsonb ?        | The student's `PracticeItemAnswer`. Null on diagnostic rows                      |
| `points_awarded`        | decimal(6,2) ? | CHECK: 0 ≤ points ≤ `max_points`                                                 |
| `max_points`            | smallint ?     |                                                                                  |
| `grading_detail`        | jsonb ?        | `ItemGradingResult` (rubric scores, test-case counts). Audit only                |
| `recorded_at`           | timestamptz    | Server clock is authoritative                                                    |

Indexes: `(user_id, item_id)`, `(session_id)`.

#### `mastery_estimates` — `MasteryEstimate`

Current `masteryEstimate` per student per topic. Domain-level mastery is never stored; it's
added up from these rows on read.

`id`, `user_id` FK (Cascade), `topic_id` FK (Restrict), `estimate` float (0–1, CHECK; always
computed on the server, never taken from a client), `observation_count` (default 0),
`last_computed_at`. **Unique:** `(user_id, topic_id)`.

#### `mastery_snapshots` — `MasterySnapshot`

History of estimates over time, for the Study Profile Radar. `id`, `user_id` FK (Cascade),
`session_id` ? FK (Set null), `topic_id` FK (Restrict), `estimate` (0–1, CHECK), `is_baseline`
(marks the diagnostic baseline), `recorded_at`. Index: `(user_id, topic_id)`.

### 3.5 Mock Exam

#### `mock_exam_items` — `MockExamItem`

One slot of an attempt's fixed 75-item paper, in display order. Holds the autosaved answer until
submission.

`id`, `session_id` FK (Cascade), `item_id` FK (Restrict), `position` (0-based), `subject_code`
(`M1`–`M4`), `answer` jsonb ? (`{ value, language? }`), `flagged` (default false), `saved_at` ?.
**Unique:** `(session_id, position)` and `(session_id, item_id)`.

#### `mock_exam_reports` — `MockExamReport`

One per submitted attempt. Always phrased as an estimate, never a guaranteed real-exam outcome.

| Column                                            | Type        | Notes                                                    |
| ------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `id`                                              | uuid PK     |                                                          |
| `session_id`                                      | uuid FK U   | → `practice_sessions` (Cascade)                          |
| `readiness_estimate`                              | smallint    | `readinessEstimate`, TOPCIT level 1–5 (CHECK)            |
| `projected_score`                                 | smallint    | 0–1000 (CHECK)                                           |
| `per_domain_breakdown`                            | jsonb       | Per subject (M1–M4): raw points and scaled score         |
| `answered_count`, `total_count`, `ungraded_count` | smallint    | Ungraded = AI grading failed, left out of the score      |
| `narrative`                                       | text        | AI-written report, or a plain fallback if the AI is down |
| `model`                                           | text ?      | Null for the fallback                                    |
| `generated_at`                                    | timestamptz |                                                          |

### 3.6 Notifications and support

#### `notifications` — `Notification`

In-app bell items for students and admins. Built from existing data when the bell loads, so
`dedupe_key` keeps that idempotent. Pruned after 30 days.

`id`, `user_id` FK (Cascade), `kind` (`NotificationKind`), `title`, `body`, `href` ?,
`dedupe_key` (e.g. `mock-exam-result:<sessionId>`), `occurred_at` (sort order), `read_at` ?,
`created_at`, `updated_at`. **Unique:** `(user_id, dedupe_key)`. Index: `(user_id, occurred_at)`.

#### `student_notification_preferences` — `StudentNotificationPreference`

One row per student: `user_id` FK U (Cascade), `study_reminders` (default true),
`weekly_progress_report` (default true), `new_question_sets` (default false), `reminder_time`
(`"HH:mm"`, default `20:00`), `reminder_days` int[] (0=Mon … 6=Sun, default Mon–Fri),
`updated_at`. There's no admin equivalent yet.

#### `reported_problems` — `ReportedProblem`

"Report a problem" submissions, stored only: `id`, `user_id` FK (Cascade), `type`
(`ReportProblemType`), `page` (free text), `description`, `created_at`. Index:
`(user_id, created_at)`.

---

## 4. Enums

| Enum                | Values                                                                                                                                                                                                                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Role`              | `STUDENT`, `ADMIN`                                                                                                                                                                                                                                                                                                      |
| `ItemType`          | `MULTIPLE_CHOICE`, `SHORT_ANSWER`, `DESCRIPTIVE`, `CRITICAL_THINKING`, `PERFORMANCE`                                                                                                                                                                                                                                    |
| `ItemOrigin`        | `HUMAN_AUTHORED`, `AI_DRAFTED`                                                                                                                                                                                                                                                                                          |
| `ReviewStatus`      | `PENDING`, `APPROVED`, `REJECTED`                                                                                                                                                                                                                                                                                       |
| `SessionMode`       | `DIAGNOSTIC`, `STUDY_AREA`, `ZEN`, `MOCK_EXAM`, `TARGETED`                                                                                                                                                                                                                                                              |
| `SessionStatus`     | `IN_PROGRESS`, `SUBMITTED`, `ABANDONED`                                                                                                                                                                                                                                                                                 |
| `NotificationKind`  | Student: `WELCOME`, `DIAGNOSTIC_REMINDER`, `STUDY_REMINDER`, `MOCK_EXAM_OPEN`, `MOCK_EXAM_RESULT`, `EXAM_COUNTDOWN`, `TOPIC_GOAL_REACHED`, `WEEKLY_SUMMARY`, `NEW_PRACTICE_ITEMS`. Admin: `ITEMS_ADDED`, `STUDENTS_REGISTERED`, `MOCK_EXAM_SUBMITTED`, `REVIEW_QUEUE_PENDING`, `GRADING_FAILURES`, `MOCK_EXAM_POOL_LOW` |
| `ReportProblemType` | `BUG`, `WRONG_ANSWER`, `CONTENT_ISSUE`, `ACCOUNT`, `OTHER`                                                                                                                                                                                                                                                              |

The API uses kebab-case versions of some of these (e.g. `ItemType.MULTIPLE_CHOICE` ↔
`"multiple-choice"`, `ReportProblemType.WRONG_ANSWER` ↔ `"wrong-answer"`). Difficulty is stored
1–5 but the Admin API speaks `easy` / `medium` / `hard`.

---

## 5. JSON columns

Typed in `@topsprep/types`, not by the database. Always validate before writing.

| Column                                     | Shape                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `practice_items.context` (and drafts)      | `PracticeItemContext`: `{ type: "text", markdown }` or `{ type: "image", imageUrl, altText }`                                                                                                                                                                                                                                                                                                                                                |
| `practice_items.content_data` (and drafts) | By `type`. **MCQ:** `{ options: [{ id, text }], answer }`. **Short Answer:** `ShortAnswerContentData` (`IDENTIFICATION` or `WRITTEN`). **Descriptive:** `{ leniencyLevel }`. **Critical Thinking:** `{ leniencyLevel, totalScore }` (40–100). **Performance:** `PerformanceContentData` by subtype: `CODING` (25 Judge0 test cases, `totalScore`), `UML_DIAGRAM` (`referenceDiagram`, `totalScore`), `CASE_ANALYSIS` (`modelAnswer`, rubric) |
| `description_grading_configs.bands`        | `DescriptionGradingBands`: `{ lenient, standard, strict }`, each a list of `{ level, min, max }`                                                                                                                                                                                                                                                                                                                                             |
| `practice_sessions.config`                 | `PracticeConfig`: `{ domain, subtopicIds, types, count, timeLimitMin, check }`                                                                                                                                                                                                                                                                                                                                                               |
| `item_responses.response_payload`          | `PracticeItemAnswer` (see `API-REFERENCE.md` §3)                                                                                                                                                                                                                                                                                                                                                                                             |
| `item_responses.grading_detail`            | `ItemGradingResult`                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `mock_exam_items.answer`                   | `{ value, language? }`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `mock_exam_reports.per_domain_breakdown`   | Per subject `M1`–`M4`: points earned, points possible, scaled score                                                                                                                                                                                                                                                                                                                                                                          |

---

## 6. Rules the database enforces

### Delete behaviour

| When you delete… | What happens                                                                                                                                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A user           | **Blocked** if they have sessions or responses (accounts are soft-deleted instead). Their mastery, snapshots, notifications, preferences and reports cascade. Items and drafts they wrote keep existing (author set to null) |
| A syllabus row   | **Blocked** while anything below it, or any item, session or mastery row, still points at it. A subtopic is the exception: items just lose the label                                                                         |
| A practice item  | **Blocked** once anyone has answered it or it's been on a Mock Exam paper. Its AI explanation cascades                                                                                                                       |
| A draft          | The promoted item stays, with `draft_id` set to null                                                                                                                                                                         |
| A session        | Its responses, Mock Exam slots and report cascade. Snapshots stay, with `session_id` set to null                                                                                                                             |

### CHECK constraints (added by hand in migrations)

| Constraint                                             | Rule                                                     |
| ------------------------------------------------------ | -------------------------------------------------------- |
| `users_goal_level_range`                               | `goal_level` is null or 1–5                              |
| `practice_items_difficulty_range`                      | `difficulty` 1–5                                         |
| `item_drafts_reviewer_not_submitter`                   | reviewer ≠ submitter                                     |
| `practice_sessions_topic_id_scoped`                    | `topic_id` only on `STUDY_AREA`                          |
| `practice_sessions_mock_exam_fields_scoped`            | `time_limit_seconds`/`score_percent` only on `MOCK_EXAM` |
| `practice_sessions_config_scoped`                      | `config` only on `TARGETED`                              |
| `practice_sessions_completed_at_requires_final_status` | `completed_at` only once the session isn't `IN_PROGRESS` |
| `item_responses_points_within_max`                     | `points_awarded` needs `max_points` and stays 0…max      |
| `mastery_estimates_estimate_is_probability`            | `estimate` 0–1                                           |
| `mastery_snapshots_estimate_is_probability`            | `estimate` 0–1                                           |
| `mock_exam_reports_readiness_level_range`              | `readiness_estimate` 1–5                                 |
| `mock_exam_reports_projected_score_range`              | `projected_score` 0–1000                                 |

Prisma doesn't know about these. If you recreate a table, carry its CHECK over by hand in the
migration.

---

## 7. Migration history

| Date       | Migration                                                                                      | What it did                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2026-08-29 | `init`                                                                                         | First `users` table                                                               |
| 2026-08-30 | `user_password_nullable_and_snake_case`                                                        | Nullable password (Google accounts), snake_case names                             |
| 2026-08-30 | `add_google_id`                                                                                | `google_id`, `citext` email                                                       |
| 2026-08-30 | `syllabus_taxonomy`                                                                            | `competency_domains`, `syllabus_topics`                                           |
| 2026-08-30 | `content_bank_review_queue`                                                                    | `practice_items`, `item_drafts`, `item_explanations`                              |
| 2026-09-07 | `practice_sessions`, `practice_sessions_topic_scope`                                           | Sessions table and the Study Area scope CHECK                                     |
| 2026-09-07 | `add_target_exam_date_and_goal_level`                                                          | Onboarding fields on `users`                                                      |
| 2026-09-15 | `add_user_first_last_name`                                                                     | Name fields                                                                       |
| 2026-09-29 | `refactor_practice_item_mcq_schema`, `add_short_answer_item_type`, `add_description_item_type` | Typed MCQ body; Short Answer and Descriptive types; `description_grading_configs` |
| 2026-10-03 | `refactor_syllabus_topic_hierarchy`                                                            | Flat `syllabus_topics` → 5-level chain (`areas` … `subtopics`)                    |
| 2026-10-03 | `restructure_item_type_to_performance`                                                         | Coding/UML/Case Analysis folded into `PERFORMANCE`                                |
| 2026-10-03 | `add_question_code_and_subtopic_label`                                                         | `question_code`, `subtopic_id`                                                    |
| 2026-10-03 | `add_mastery_tracking`                                                                         | `item_responses`, `mastery_estimates`, `mastery_snapshots`                        |
| 2026-10-10 | `graded_item_responses`                                                                        | Points, payload and grading detail on responses                                   |
| 2026-10-10 | `mock_exam_attempts`                                                                           | `mock_exam_items`, `mock_exam_reports`                                            |
| 2026-10-10 | `notifications`                                                                                | `notifications`                                                                   |
| 2026-10-29 | `practice_sessions_targeted_config`                                                            | `TARGETED` mode and `config`                                                      |
| 2026-10-30 | `account_settings_notifications_reports_soft_delete`                                           | Preferences, problem reports, `users.deleted_at`                                  |
| 2026-10-31 | `rename_area_to_domain_critical_thinking_context`                                              | `Area` → `Domain`, `CRITICAL_THINKING` type, `context` column                     |
| 2026-10-31 | `remove_competency_domain`                                                                     | `CompetencyDomain` dropped; `domains` is the top level                            |

---

## 8. Gaps worth knowing about

1. **No reviewer role.** `Role` has only `STUDENT` and `ADMIN`. A reviewer account needs a
   migration first.
2. **No Review Queue yet.** Drafts can be created and listed, but no route approves, rejects or
   promotes one. A new "draft" is also stored as `REJECTED`, so "rejected by a reviewer" and
   "never submitted" look the same. A real Review Queue will need its own status.
3. **`item_drafts.difficulty` has no CHECK.** `practice_items` limits it to 1–5; drafts don't.
4. **Student details aren't stored.** `studentId`, `program` and year level are accepted by
   `POST /admin/users` but `users` has no columns for them.
5. **No offline-replay key yet.** `item_responses` has no `client_response_id`, `time_spent_ms`
   or client `answered_at`. `DATA-MODEL.md` plans these for offline sync.
6. **`DATA-MODEL.md` is behind.** It still shows `CompetencyDomain`/`SyllabusTopic` and says
   refresh tokens are stored in PostgreSQL (they're JWTs revoked through Redis).
