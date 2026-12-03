# Schema changes and database errors — October 2026

**Who this is for:** everyone pulling `dev/refactor-practiceitem-schema` (Aaron) or
`feat/lorraine/guided-learning` (Lorraine), or using the shared Neon database from `.env`.
**Last checked:** 2026-10-10, against the shared Neon DB (read-only) and a local rehearsal.

If you're here because of an error, start with
[§1 Getting a database error?](#1-getting-a-database-error). The rest explains what changed and
why.

---

## 1. Getting a database error?

| What you see                                                                                                        | Why                                                                                                                                                                 | Fix                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `P3018 … relation "item_responses" already exists` on `migrate deploy`                                              | The DB already has old mastery tables from another branch (see [§4](#4-why-the-shared-neon-db-is-broken))                                                           | Shared Neon: [§5](#5-repairing-the-shared-neon-db). Your local DB: [§6](#6-repairing-your-local-db)    |
| `migrate status`: _"migrations from the database are not found locally: 20260920110627_mastery_bkt_response_log …"_ | Same cause — those two migrations came from the old `feat/be-knowledge-tracing-model` branch                                                                        | Same as above                                                                                          |
| `migrate status`: _"…not found locally: 20260929120000_add_mastery_tracking"_                                       | Your DB ran `main`'s copy of the mastery migration; Aaron's branch renamed it to `20261003110000_add_mastery_tracking` (see [§3](#3-the-renamed-mastery-migration)) | Local DB: [§6](#6-repairing-your-local-db)                                                             |
| `prisma migrate dev` says _"Drift detected… We need to reset the database. Do you want to continue?"_               | Normal when your branch's history differs from the DB's                                                                                                             | **Answer No if it's the shared Neon DB.** It deletes everyone's data. See [§8](#8-rules-going-forward) |
| App error `P2021` _"The table `public.notifications` does not exist"_ (or `mock_exam_items`, `mock_exam_reports`)   | The code is ahead of the DB — new migrations aren't applied                                                                                                         | Apply them: [§5](#5-repairing-the-shared-neon-db) (Neon) or `migrate deploy` (local)                   |
| App error `P2022` _"The column `item_responses.points_awarded` does not exist"_                                     | Same — `20261010070923_graded_item_responses` isn't applied                                                                                                         | Same                                                                                                   |
| TypeScript: _"`NotificationKind` / `mockExamItem` does not exist on @topsprep/db"_                                  | The Prisma client wasn't regenerated after pulling                                                                                                                  | `pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build`                              |

> After pulling schema changes, always run `pnpm --filter @topsprep/db generate` (and `build`),
> then restart `turbo run dev`.

---

## 2. Migration timeline

Every migration in `packages/db/migrations/`, oldest first. **Bold** = new since `main`.

| Migration                                                         | From                     | What it does                                                                                                                     |
| ----------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `20260829072554_init` … `20260915090000_add_user_first_last_name` | `main`                   | Users, auth, syllabus, content bank, review queue, practice sessions, exam goal, first/last name (unchanged)                     |
| **`20260929153030_refactor_practice_item_mcq_schema`**            | Aaron                    | `practice_items`/`item_drafts`: `payload` → `question`, `explanation`, `content_data` columns                                    |
| **`20260929154117_add_short_answer_item_type`**                   | Aaron                    | `ItemType` gains `SHORT_ANSWER`                                                                                                  |
| **`20260929155818_add_description_item_type`**                    | Aaron                    | `ItemType` gains `DESCRIPTION`; new `description_grading_configs` table                                                          |
| **`20261003092822_refactor_syllabus_topic_hierarchy`**            | Aaron                    | Drops flat `syllabus_topics`; adds `areas` → `sections` → `subsections` → `topics` → `subtopics`                                 |
| **`20261003094342_restructure_item_type_to_performance`**         | Aaron                    | `ItemType` `CODING` + `DIAGRAM` merged into `PERFORMANCE` (subtype lives in `content_data.subtype`)                              |
| **`20261003100611_add_question_code_and_subtopic_label`**         | Aaron                    | `practice_items`/`item_drafts`: `question_code` (unique), `subtopic_id`                                                          |
| **`20261003110000_add_mastery_tracking`**                         | Gianna, renamed by Aaron | `item_responses`, `mastery_estimates`, `mastery_snapshots` (BKT). Same as `main`'s `20260929120000_add_mastery_tracking`, see §3 |
| **`20261010070923_graded_item_responses`**                        | Lorraine                 | `item_responses`: `response_payload`, `points_awarded`, `max_points`, `grading_detail`                                           |
| **`20261010085429_mock_exam_attempts`**                           | Lorraine                 | New `mock_exam_items`, `mock_exam_reports`; index on `practice_sessions`                                                         |
| **`20261010104406_notifications`**                                | Lorraine                 | New `notifications` table + `NotificationKind` enum                                                                              |

Not in any of our branches' history, but **present on the shared Neon DB**:
`20260920110627_mastery_bkt_response_log` and `20260920110700_mastery_probability_checks` (from
the old `feat/be-knowledge-tracing-model` branch).

---

## 3. The renamed mastery migration

`main` has `20260929120000_add_mastery_tracking` (Gianna's BKT tables). Aaron's branch renamed it to
`20261003110000_add_mastery_tracking` and changed two foreign keys:

- **Why renamed:** its original timestamp sorted _before_ Aaron's migrations, but it has to run
  _after_ the syllabus refactor.
- **Why the foreign keys changed:** `mastery_estimates.topic_id` and `mastery_snapshots.topic_id`
  now reference `topics` instead of `syllabus_topics`, which no longer exists after the refactor.

The tables it creates are otherwise identical. Consequences:

- A DB that ran `main`'s version can't simply move to Aaron's branch. Prisma sees
  `20260929120000` as unknown, and `20261003110000` fails because the tables exist.
- Once Aaron's branch merges into `main`, `main`'s `20260929120000` folder should be deleted,
  leaving only `20261003110000`. Whoever merges should check that.

---

## 4. Why the shared Neon DB is broken

`prisma migrate status` on Neon (2026-10-10):

```
The last common migration is: 20261003100611_add_question_code_and_subtopic_label
Not yet applied:      20261003110000_add_mastery_tracking, 20261010070923_graded_item_responses,
                      20261010085429_mock_exam_attempts, 20261010104406_notifications
Not found locally:    20260920110627_mastery_bkt_response_log, 20260920110700_mastery_probability_checks
```

So Neon has all of Aaron's migrations up to `20261003100611`. It also has the old
knowledge-tracing branch's `item_responses`, `mastery_estimates` and `mastery_snapshots` tables,
in an older shape: `client_response_id`, `answered_at`, `time_spent_ms`, a required
`response_payload`, and no foreign key to `topics`.

`20261003110000_add_mastery_tracking` therefore fails on Neon with
`relation "item_responses" already exists`. Every migration after it is blocked, which is why the
app reports missing tables and columns.

Checked on Neon, read-only:

- **Those three tables are empty** (0 rows each).
- Everything else matches Aaron's schema exactly: 863 practice items, 2 users, 14 sessions.
- **Nothing needs a reset.** Dropping the three empty tables and clearing two bookkeeping rows is
  enough.

---

## 5. Repairing the shared Neon DB

**One person runs this, after the team agrees.** It was rehearsed on a local copy built to match
Neon's exact state. Before the repair, `migrate deploy` failed with `P3018`. After it, all four
migrations applied and `prisma migrate diff` reported _"No difference detected"_.

1. **Back up first.** In the Neon console, create a branch or snapshot of the database. It's
   instant and free, and it's the undo button.
2. Make sure your checkout has all four migrations listed in §4 (pull
   `feat/lorraine/guided-learning`, or Aaron's branch for only the first one).
3. Run this SQL on Neon (Neon SQL editor, or `psql "$DIRECT_URL"`). It stops by itself if any of
   the three tables has data:

   ```sql
   BEGIN;
   -- Stop if any of the leftover tables holds data (they must be empty to drop safely).
   DO $$
   BEGIN
     IF (SELECT count(*) FROM item_responses) + (SELECT count(*) FROM mastery_estimates)
        + (SELECT count(*) FROM mastery_snapshots) > 0 THEN
       RAISE EXCEPTION 'Leftover mastery tables are not empty - stop and ask the team';
     END IF;
   END $$;
   DROP TABLE item_responses, mastery_snapshots, mastery_estimates;
   DELETE FROM _prisma_migrations WHERE migration_name IN (
     '20260920110627_mastery_bkt_response_log',
     '20260920110700_mastery_probability_checks',
     '20261003110000_add_mastery_tracking'  -- only present if a failed deploy already ran
   );
   COMMIT;
   ```

4. Apply the pending migrations. Use **`deploy`, never `dev`**:

   ```bash
   pnpm --filter @topsprep/db migrate:deploy
   pnpm --filter @topsprep/db migrate:status   # → "Database schema is up to date!"
   ```

5. Tell the team in the group chat so nobody re-runs it.

**If you're on Aaron's branch** (without Lorraine's three migrations), steps 3–4 still work. Only
`20261003110000_add_mastery_tracking` gets applied, and the other three apply later when that
branch is merged.

**Branches that don't have these migrations yet** (e.g. `main` before the merge) will see
_"migrations not found locally"_ on `migrate status` once Neon is repaired. That's expected and
harmless for running the app. Just don't run `migrate dev` against Neon from such a branch.

---

## 6. Repairing your local DB

Your local Docker DB (`topsprep_dev`) holds only your own test data, so resetting it is fine:

```bash
docker compose -f infra/docker-compose.yml up -d
# Point Prisma at the LOCAL db for these commands only — NOT the Neon URL in .env:
export DIRECT_URL=postgresql://topsprep:topsprep@localhost:5432/topsprep_dev
export DATABASE_URL=$DIRECT_URL
pnpm --filter @topsprep/db exec prisma migrate reset   # drops the DB, re-applies every migration
pnpm --filter @topsprep/db seed                        # syllabus taxonomy + Description grading bands
# No real-content import step: docs/question_bank/'s scripts + source spreadsheets were removed
# (2026-11-03, dead PERFORMANCE-type tooling plus its still-live-type siblings) — the Content
# Bank has zero real items until that tooling is rebuilt from scratch against the current schema.
pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build
```

Run these in a terminal you close afterwards, so the exported local URL doesn't leak into later
commands.

Inline env vars override `.env` (dotenv never overwrites variables that are already set), so
this can't touch Neon. **Check the `Datasource "db": … at "localhost:5432"` line Prisma prints
before you confirm the reset.** If it says `neon.tech`, stop.

---

## 7. What changed, table by table

### Content bank (Aaron)

- **`practice_items`, `item_drafts`:**
  - The `payload` JSON is replaced by `question` (text), `explanation` (text) and `content_data`
    (type-specific JSON).
  - New `question_code`: unique; the official question bank's ID, e.g. `M3-3.3.1.1-001`.
  - New `subtopic_id`: optional, `SET NULL` on delete.
- **`ItemType` enum:** now `MCQ`, `SHORT_ANSWER`, `DESCRIPTION`, `PERFORMANCE`. `CODING` and
  `DIAGRAM` are gone; Performance subtypes (`CODING`, `UML_DIAGRAM`, `CASE_ANALYSIS`) live in
  `content_data.subtype`.
- **`description_grading_configs`** (new): a singleton holding the Description rubric's leniency
  bands.
- **Syllabus:** `syllabus_topics` is replaced by the 5-level chain `areas` (M1–M4) → `sections` →
  `subsections` → `topics` → `subtopics`. Items, drafts, sessions and mastery attach at `topics`,
  so the column is still called `topic_id`.

### Mastery (Gianna; renamed migration, see §3)

- **`item_responses`:** one row per submitted answer, any mode. It carries `is_correct` and
  `counts_toward_mastery` (true only for MCQ and Short Answer).
- **`mastery_estimates`:** current BKT estimate per (user, topic). The estimate must lie between
  0 and 1 (CHECK).
- **`mastery_snapshots`:** the estimate's history; `is_baseline` marks the diagnostic baseline.

### Graded responses (Lorraine, `20261010070923`)

- **`item_responses`** gains:
  - `response_payload` (JSON): the student's answer; null on diagnostic rows.
  - `points_awarded` (decimal 6,2) and `max_points` (smallint): the server-graded score. Points
    per type: MCQ 5, Short Answer 10, Description 30, Performance 40–100 as set by the admin.
  - `grading_detail` (JSON): per-criterion rubric scores and test-case counts. Its `status` is
    `"ungraded"` when an AI or Judge0 step failed, in which case no score is guessed.
  - CHECK `item_responses_points_within_max`: points are either both null or
    `0 ≤ points_awarded ≤ max_points`.

### Mock Exam (Lorraine, `20261010085429`)

- **`mock_exam_items`** (new): one row per slot of an attempt's fixed 75-item paper.
  - Holds `position`, `subject_code` (M1–M4), the autosaved `answer`, `flagged` and `saved_at`.
  - Unique on (session, position) and (session, item).
  - Deleted with its session; an item that appeared on an attempt can't be deleted.
- **`mock_exam_reports`** (new): one per submitted attempt.
  - Holds `readiness_estimate` (CHECK 1–5), `projected_score` (CHECK 0–1000),
    `per_domain_breakdown`, `answered_count`, `total_count`, `ungraded_count`, `narrative` and
    `model`.
- **`practice_sessions`:** new index on (`user_id`, `mode`, `started_at`) for the
  once-per-week limit check.

### Notifications (Lorraine, `20261010104406`)

- **`notifications`** (new): in-app notifications for students and admins (the header bell).
  - Columns: `kind`, `title`, `body`, `href`, `dedupe_key`, `occurred_at`, `read_at`.
  - Unique on (`user_id`, `dedupe_key`); deleted with the user.
  - Rows are _generated_ from existing data whenever a user's bell loads (at most once a minute
    per user), so nothing has to remember to "send" one.
  - Rows older than 30 days are pruned.
  - Code lives in `apps/api/src/notifications/`.
- **`NotificationKind`** enum (new):
  - Student kinds: `WELCOME`, `DIAGNOSTIC_REMINDER`, `STUDY_REMINDER`, `MOCK_EXAM_OPEN`,
    `MOCK_EXAM_RESULT`, `EXAM_COUNTDOWN`, `TOPIC_GOAL_REACHED`, `WEEKLY_SUMMARY`,
    `NEW_PRACTICE_ITEMS`.
  - Admin kinds: `ITEMS_ADDED`, `STUDENTS_REGISTERED`, `MOCK_EXAM_SUBMITTED`,
    `REVIEW_QUEUE_PENDING`, `GRADING_FAILURES`, `MOCK_EXAM_POOL_LOW`.
  - Adding a kind needs a migration (`ALTER TYPE … ADD VALUE`).

### Hand-added CHECK constraints

Prisma doesn't model CHECKs, so these live only in migration SQL. `prisma migrate diff` won't show
them. Don't remove them when editing those migrations:

- `practice_items`: `difficulty BETWEEN 1 AND 5`
- `mastery_estimates_estimate_is_probability`, `mastery_snapshots_estimate_is_probability`
- `item_responses_points_within_max`
- `mock_exam_reports_readiness_level_range`, `mock_exam_reports_projected_score_range`
- `questions_practical_kind_type_check`: `practical_kind` only on `CRITICAL_THINKING` questions

---

### 7a. Practical Playground questions (2026-11-23)

Migration `20261123073038_practical_questions` (applied to the local dev DB).

- New enum `PracticalKind`: `USE_CASE`, `CLASS`, `SEQUENCE`, `ACTIVITY`, `STATE`, `ERD`,
  `FLOWCHART`, `OTHER_DIAGRAM`, `CODE`.
- `questions.practical_kind` (nullable `PracticalKind`) plus index `questions_practical_kind_idx`.
- `model_answers.model_diagram_xml` (nullable `TEXT`): draw.io XML of the model diagram.
- CHECK `questions_practical_kind_type_check`: `practical_kind IS NULL OR type = 'CRITICAL_THINKING'`
  (added by hand in the migration).
- Downstream: `@topsprep/db` now exports `PracticalKind`, `Question.practicalKind` and
  `ModelAnswer.modelDiagramXml`. After pulling, run
  `pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build`.
  Shared Neon DB: applied on 2026-11-23 with `pnpm --filter @topsprep/db migrate:deploy`, before
  PR #92 merged (an exception to rule 2 in §8: the change is additive, so code without it keeps
  working). It was the only pending migration.

---

### 7b. Simulation exam paper (2026-11-25)

Migration `20261124235520_simulation_exam` (applied to the local dev DB only; Neon is NOT
migrated yet).

- New table `simulation_exams` (`id` UUIDv7, `name`, `created_at`): the one fixed
  "Official TOPCIT Mock Simulation Exam" paper.
- New table `simulation_exam_items` (`id`, `exam_id`, `question_id`, `position`, `points`):
  `exam_id` FK to `simulation_exams` with `ON DELETE CASCADE`; `question_id` FK to `questions`
  with `ON DELETE RESTRICT` and a unique index (a question is on at most one paper); unique
  `(exam_id, position)`; index on `exam_id`.
- CHECK `simulation_exam_items_position_check`: `position > 0` (1-based; added by hand).
- CHECK `simulation_exam_items_points_check`: `points > 0` (added by hand).
- Downstream: `@topsprep/db` now exports the `SimulationExam` and `SimulationExamItem` types and
  `Question.simulationExamItem`. After pulling, run
  `pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build`.
  Shared Neon DB: not migrated yet. Apply later with `pnpm --filter @topsprep/db migrate:deploy`
  (never `migrate:dev`).

**Follow-up (2026-11-26): original question numbers.** Migration
`20261126020000_simulation_exam_item_numbers` (applied to the local dev DB only; Neon dev and prod
are NOT migrated yet. Dev gets it on the next dev deploy's `migrate:deploy` step).

- `simulation_exam_items.display_number INTEGER NOT NULL`: the original TOPCIT question number.
  Existing rows were backfilled with `display_number = position` before the NOT NULL was set.
- `simulation_exam_items.part_number INTEGER NULL`: 1, 2, 3... for one part of a multi-part
  question (each part stays its own stored question with its own type, points and grading); NULL
  for a single-part question.
- Unique `(exam_id, display_number, part_number)` (Prisma `@@unique`), plus a hand-written partial
  unique index `simulation_exam_items_exam_id_display_number_single_key` on
  `(exam_id, display_number) WHERE part_number IS NULL`, because Postgres treats NULLs as distinct
  (two single-part rows with the same number would otherwise slip through). `prisma migrate diff`
  reports no drift for it.
- CHECK `simulation_exam_items_display_number_check`: `display_number > 0`.
- CHECK `simulation_exam_items_part_number_check`: `part_number IS NULL OR part_number > 0`.
- Downstream: `SimulationExamItem` gains `displayNumber` and `partNumber`. After pulling, run
  `pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build`. The importer reads
  optional `number`/`part` per item (see `import-simulation-exam.ts`).

---

## 8. Rules going forward

1. **Never run `prisma migrate dev` against the shared Neon DB.** It's the command that offers to
   reset everything. Create migrations against your local Docker DB (§6 shows how to point Prisma
   at it), commit them, and apply them to Neon with `migrate:deploy`.
2. **Don't apply an unmerged branch's migrations to Neon.** That's how the old knowledge-tracing
   tables got there. Use your local DB for branch work, and apply to Neon only from the branch the
   team is integrating on.
3. **Don't rename or edit a migration that has been applied anywhere shared.** If you must (as in
   §3), write it down here.
4. **After pulling, run `generate` and `build` for `@topsprep/db`**, then restart dev.
5. **Before confirming any Prisma prompt, read the `Datasource … at "<host>"` line.**
