TOPSPREP Data Model

::: wrap
::: masthead
TOPSPREP · Official data model

# TOPSPREP Data Model

A full entity-relationship reference covering every module in the system —
Auth, Content Bank, Progress Sync, Roadmap, Review Queue, and the Mock Exam
reporting path. Five of the twelve decisions that used to gate this document
are now resolved; the remaining seven are formally deferred, each with an
explicit trigger for when to revisit it, so "open" never quietly drifts into
"forgotten."

::: meta-grid
<div>

Derived from

ARCHITECTURE.md · PREPCIT-SRS.md · PREPCIT.md · FEATURES.md ·
CONVENTIONS.md

</div>

<div>

Currently in the schema

`User`/`Role` (native uuid/citext/timestamptz types, `googleId`,
`emailVerifiedAt`), `CompetencyDomain`, `SyllabusTopic` (flat, D3 still
open), `PracticeItem`, `ItemDraft`, `ItemExplanation`, `PracticeSession`
(D4 resolved) — Phase 2 of implementation, stopping at the Study Streak's
session-tracking need

</div>

<div>

Entities proposed

18 across 7 owning modules

</div>

<div>

Status

D1, D2, D4, D5, D6 decided. A1, A3, A4, A5 confirmed. D3, D7–D12 and A2, A6
deferred, each with a stated ping trigger. Naming convention (Part 6) is now
enforced, not aspirational.

</div>
:::
:::

::: section

## How to read this

Three levels of confidence, marked throughout

Every entity still carries one of these three statuses. A fourth state — a
**decision**, resolved or deferred — is not a confidence level, so it isn't a
dot; Part 1 marks each decision with a plain **Resolved** or **Deferred**
label instead, and Part 4 below reflects the downstream effect on whichever
entities that decision gates.

::: legend
<div>

[]{.dot .settled}Documented

The docs state this directly, or a decision in Part 1 has settled it. Modeling
it is mechanical — the shape follows from what is now written down.

</div>

<div>

[]{.dot .open}Gated

Shape depends on a decision that is still deferred. The entity is shown in one
plausible form, with the governing decision referenced inline as
[D3]{.ref} — check Part 1 before building against it.

</div>

<div>

[]{.dot .assume}Inferred

Required for a documented feature to function, but never stated outright.
Listed as an assumption so it can be rejected rather than absorbed silently.

</div>
:::
:::

::: {#decisions .section}

## Part 1 · Decisions

Five resolved, seven deferred

D1 and D2 were the consequential ones — each reshaped several tables and at
least one module boundary — and both are now decided. The remaining seven are
narrower, and none of them blocks work that isn't already touching the area
they gate. Each deferred item below carries the exact trigger for revisiting
it, so a PR touching that area is the moment to come back to this document,
not a signal to improvise a local answer.

### Resolved

::: d-head
[D1]{.d-id}

#### Does Review Queue share Content Bank's table, or get its own? — **Resolved: separate tables** {#does-review-queue-share-content-banks-table-or-get-its-own .d-title}

:::

**Verdict: Option B.** `item_drafts` is owned by the Review Queue workflow and
stores AI-generated/unapproved items. `practice_items` contains only approved
items that are safe to serve to students. Approval promotes a row from
`item_drafts` to `practice_items` — a draft is then physically incapable of
being served to a student, a structural guarantee rather than a
query-discipline one. This is what non-negotiable design rule #3
(AI-drafted items must never auto-publish) is now enforced _by the schema_,
not merely by every query remembering to filter on a status column.

Downstream effects: `ReviewSubmission` as a standalone table is gone — its
columns (`status`, `submittedById`, `reviewerId`, `reviewNotes`,
`submittedAt`, `reviewedAt`) now live directly on `ItemDraft`, since under this
option the review workflow _is_ the draft's lifecycle, not a separate record
pointing at a shared item. `PracticeItem` drops the `status`/review columns
entirely — see the entity reference in Part 4.

Note this only decides the AI-drafted path. Design rule #3 mandates the
review queue for AI-drafted items specifically; nothing requires a
human-authored item to pass through `item_drafts` first, so `PracticeItem`
keeps a nullable `draftId` recording provenance when an item did originate as
a promoted draft, rather than making it mandatory.

ARCHITECTURE.md §8 (updated to reflect this) · CONVENTIONS.md §11

::: d-head
[D2]{.d-id}

#### What granularity is `masteryEstimate` actually tracked at? — **Resolved: per topic** {#what-granularity-is-masteryestimate-actually-tracked-at .d-title}

:::

**Verdict: Option A.** Mastery estimates are stored per `SyllabusTopic`.
Domain-level mastery (Technology vs. Business/Strategy, for the Study Profile
Radar and the upper tier of two-tier routing) is calculated from the topic
scores on read — it is never itself a stored row. `MasteryEstimate` is unique
on `(userId, topicId)`; there is no parallel domain-scoped table or
discriminator column.

This is the single most consequential resolution in this document: it fixes
the primary key of `MasteryEstimate` and `MasterySnapshot`, confirms that the
Knowledge Map and Roadmap read real stored numbers rather than a second
derived model, and settles that the two-tier routing described as the
capstone's core research contribution operates on topic-level data with
domain-level aggregation computed at query time — not two independently
drifting estimates.

CLAUDE.md terminology · FEATURES.md (Knowledge Map, Adaptive Review Engine) ·
PREPCIT.md SO3–SO5

::: d-head
[D5]{.d-id}

#### Is Session History server-side, client-side, or both? — **Resolved: both** {#is-session-history-server-side-client-side-or-both .d-title}

:::

**Verdict: both, client as cache, server as canonical.** Completed sessions
save to IndexedDB locally for offline access and PWA persistence, and sync to
PostgreSQL when connectivity is available. PostgreSQL is the canonical source
of truth for response history, mastery calculations, admin analytics, and
long-term trends — the local copy is never authoritative, and a
client-calculated mastery value is never accepted as-is (Progress Sync always
recomputes from the server-side response log, per the module's own
definition). SRS 4.4 (UC-4.4) has been updated to state this explicitly rather
than describing local storage as the record of truth.

This does not change any table shape already drawn for `PracticeSession` /
`ItemResponse` — those were already modeled server-side. It resolves the
_wording_ conflict between SRS 4.4 (which read as client-only) and
ARCHITECTURE.md §4–§5 (server-canonical), in the server-canonical direction.

SRS 4.4 (updated) · ARCHITECTURE.md §4–§5 · FEATURES.md (Session History Log)

::: d-head
[D6]{.d-id}

#### Where do refresh tokens live? — **Resolved: PostgreSQL** {#where-do-refresh-tokens-live .d-title}

:::

**Verdict: PostgreSQL.** Refresh tokens and their rotation/revocation state are
a `refresh_tokens` table (Part 4), treated as the durable source of truth for
the rotation chain the security requirements mandate (each refresh invalidates
its predecessor; reuse of a superseded token must be detectable). Redis keeps
its original, narrower scope: temporary JWT revocation data only — it takes on
no new durability responsibility. `RefreshToken` in Part 4 is no longer gated.

ARCHITECTURE.md §5, §9

::: d-head
[D4]{.d-id}

#### One session table, or one per mode? — **Resolved: one table** {#one-session-table-or-one-per-mode .d-title}

:::

**Verdict: one `practice_sessions` table across Diagnostic, Study Area, Zen
Mode, and Mock Exam**, with a `mode` enum and nullable mode-specific columns
(`topicId` for Study Area; `timeLimitSeconds`/`scorePercent` for Mock Exam) —
option A from this decision's original framing, kept rather than forking four
near-identical session lifecycles (and `ItemResponse`'s reference target)
across four tables, for a 5-person team on a capstone timeline. `PracticeSession`
in Part 4 is no longer gated; `ItemResponse` shipped via Progress Sync's
response-log/BKT ticket ("Initial Knowledge Graph Calculation") — see
`docs/TO-RESOLVE.md` #38 for what's still deferred on it (`clientResponseId`/
`answeredAt`/`timeSpentMs`, and server-side `isCorrect` grading).

SRS Modules 2–3 · FEATURES.md (Review modes)

### Deferred

Each item below is intentionally parked. "Deferred" means: don't spend time
deciding it now, and don't let a ticket in the named area quietly pick an
answer either — flag it back to this document first.

::: d-head
[D3]{.d-id}

#### Is a "competency node" the same thing as a "syllabus topic"? — Deferred {#is-a-competency-node-the-same-thing-as-a-syllabus-topic .d-title}

:::

**Ping trigger:** revisit before or during any work touching Roadmap, syllabus
topics, or the Knowledge Map.

The proposal asks for the Roadmap to be organized "by official TOPCIT
syllabus division ... so each roadmap entry maps directly to a nameable
syllabus topic". The Knowledge Map speaks instead of competency nodes. If
those are one flat level, `SyllabusTopic` is a simple table; if division and
topic are two levels, it needs a self-referencing parent and every mastery
rollup has to pick a level. `SyllabusTopic.parentId` in Part 4 stays modeled
but gated on this.

PREPCIT.md SO15 · FEATURES.md (Knowledge Map)

::: d-head
[D7]{.d-id}

#### Coding test cases: JSONB payload or their own table? — Deferred {#coding-test-cases-jsonb-payload-or-their-own-table .d-title}

:::

**Ping trigger:** revisit before or during any work touching Execution
Service, Judge0, coding test cases, or coding assessment.

The architecture specifies JSONB on `items` to absorb heterogeneous item
types. Test cases fit that description, but they also have a fixed, uniform
shape, they are fetched per submission by Execution Service, and some must
stay hidden from the student. A dedicated table gives referential integrity
and lets hidden cases be excluded by query rather than by application
filtering. `ItemTestCase` in Part 4 stays gated on this.

ARCHITECTURE.md §4 · SRS 3.4

::: d-head
[D8]{.d-id}

#### Who persists Judge0 results, and how much of them? — Deferred {#who-persists-judge0-results-and-how-much-of-them .d-title}

:::

**Ping trigger:** revisit before or during any work touching Execution
Service, Judge0, coding test cases, or coding assessment.

Execution Service is defined as a pure proxy with no database access.
Something else therefore has to write per-test-case outcomes — presumably
Progress Sync, since it owns the response log, but no doc names an owner.
Also unsettled: whether raw Judge0 output (stdout, compile errors, timing) is
retained at all, or only the pass/fail verdict. `ExecutionResult` in Part 4
stays gated on this.

ARCHITECTURE.md §4, §7

::: d-head
[D9]{.d-id}

#### How is a diagram self-assessment recorded? — Deferred {#how-is-a-diagram-self-assessment-recorded .d-title}

:::

**Ping trigger:** revisit before or during any work touching Diagnostic
diagram items, Study Area/Zen Mode diagramming, ERD-style student diagram
creation, or diagram self-assessment more generally.

Diagramming is self-assessed against a reference, with no backend grading
call. FEATURES nonetheless says practical-task results are "tracked and
displayed" while being excluded from the mastery model — and tracking implies
persistence. What is stored, though, is undefined: a binary self-verdict, a
confidence rating, the student's actual diagram XML, or nothing at all.
`ItemResponse.responsePayload` in Part 4 stays gated on this for diagram-type
rows specifically.

FEATURES.md (out of scope §3) · ARCHITECTURE.md §6

::: d-head
[D10]{.d-id}

#### Does the database know about the pilot study groups? — Deferred {#does-the-database-know-about-the-pilot-study-groups .d-title}

:::

**Ping trigger:** revisit before or during any research-side work: evaluation
of the system, or the adaptive-vs-control group design.

The comparative pilot — adaptive-engine group against a static-review control
— is the project's central research claim. No document says where group
assignment lives. If the system is to serve a genuinely non-adaptive
experience to control participants, it must know which group a user is in,
which makes this a schema concern rather than a purely administrative one.
`User.studyGroup` in Part 4 stays gated on this.

FEATURES.md (Evaluation plan) · PREPCIT.md Part 6

::: d-head
[D11]{.d-id}

#### How is analytics consent represented? — Deferred {#how-is-analytics-consent-represented .d-title}

:::

**Ping trigger:** revisit before or during any research-side work: evaluation
of the system, adaptive-vs-control group design, use of practice data for the
pilot study, or consent for practice-data use specifically.

**Update 2026-10-16:** the SRS Security NFR no longer gates Admin access on
recorded consent. Admins may view a student's answering data for overview
purposes; students are told so in the Terms & Conditions shown at sign-up, and
signing up is the agreement — no consent column is stored. What remains open
here is consent for _research_ use of practice data in the pilot study.
`User.analyticsConsentAt` in Part 4 stays gated on that.

SRS Non-functional · Security

::: d-head
[D12]{.d-id}

#### Password reset — unscoped by the architecture's own admission — Deferred, **high priority** {#password-reset-unscoped-by-the-architectures-own-admission .d-title}

:::

**Ping trigger:** revisit before or during _any_ work on the Auth module —
this one is marked high priority specifically because, unlike the other
deferred items, it must be decided before Auth implementation starts, not
merely before the specific reset-flow ticket. Building Auth without an answer
here risks the same convention-drift problem Part 6 describes for column
naming: a stub gets implemented under time pressure and quietly becomes the
de facto answer.

Section 9 of ARCHITECTURE.md states plainly that the reset flow is "not yet
scoped anywhere", while noting that reset tokens would need the same
single-use, short-expiry treatment as refresh tokens. `PasswordResetToken` in
Part 4 remains a placeholder shape, not a proposal — do not build against it
without re-confirming this decision first.

ARCHITECTURE.md §9
:::
:::

::: {#assumptions .section}

## Part 2 · Assumptions

Four confirmed, two deferred

These were never a choice between alternatives — they are things the model
needs in order to support a documented feature, which no document actually
states. Confirming one turns it from an inference into a documented fact;
deferring one keeps it exactly as inferred-but-unconfirmed as before.

### Confirmed

::: d-head
[A1]{.d-id}

#### `User.password` must become nullable — **Confirmed** {#user.password-must-become-nullable .d-title}

:::

**Why:** the registration use case describes "password_hash _or_ google_id
populated as appropriate", so a Google-only account has no password to hash.
The originally-merged migration declared `password` as `NOT NULL`, which makes
Google OAuth impossible to satisfy as written.

**What changed:** `schema.prisma`'s `User.password` is now `String?`, and
migration `20260830100000_user_password_nullable_and_snake_case` applies
`ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL` against the
already-shipped table. This is a correction to the initial migration, not a
new column — no data is lost, and no existing row (all of which currently
have a password) is affected by relaxing the constraint.

SRS UC-1.1 · migration `20260829072554_init` → corrected by
`20260830100000_user_password_nullable_and_snake_case`

::: d-head
[A3]{.d-id}

#### `readinessEstimate` — **Confirmed: store both the 5-level classification and the 0–1000 projected score** {#readinessestimate-is-one-of-five-levels-not-a-01000-score .d-title}

:::

**Why:** the glossary defines `readinessEstimate` as an estimate "vs. TOPCIT's
5-level scale", so the 5-level classification is the primary, user-facing
value — but TOPCIT itself scores 0–1000 across those five levels, and
discarding the finer-grained number would throw away information the pilot's
analytics and any future re-calibration of the level thresholds will want.

**What this means:** `MockExamReport` (Part 4) carries both
`readinessEstimate` (smallint, 1–5, the level shown to the student) and
`projectedScore` (smallint, 0–1000, retained for analytics and future use).
Neither supersedes the other — the level is what the student sees; the score
is what a later analysis reads.

CLAUDE.md terminology · PREPCIT.md Part 2

::: d-head
[A4]{.d-id}

#### Cached AI explanations are per item, not per student — **Confirmed** {#cached-ai-explanations-are-per-item-not-per-student .d-title}

:::

**Why:** the performance requirement says explanations are "cached per item
after first generation" — one shared explanation per item, reused by every
student who answers it, not a personalized one. The one-to-one relationship
between `PracticeItem` and `ItemExplanation` in Part 3/4 was already modeled
this way; this confirms it rather than changing anything.

SRS Non-functional · Performance

::: d-head
[A5]{.d-id}

#### `ItemResponse.clientResponseId` is a client-generated idempotency key — **Confirmed** {#offline-responses-need-a-client-generated-idempotency-key .d-title}

:::

**Why:** Progress Sync must reconcile queued responses a client pushes on
reconnect after offline practice. Without a client-supplied stable
identifier, an interrupted sync replays responses and corrupts the canonical
log that mastery is recomputed from. The server deduplicates on this key
(unique with `userId`) — a retried or replayed submission with the same key
is a no-op, not a second row. Already modeled this way in Part 3/4; this
confirms the intent rather than changing the shape.

ARCHITECTURE.md §4 (Progress Sync)

### Deferred

::: d-head
[A2]{.d-id}

#### Item difficulty is a five-tier scale — Deferred {#item-difficulty-is-a-five-tier-scale .d-title}

:::

**Ping trigger:** revisit before or during any work touching item authoring,
difficulty tiers, or question creation.

The proposal calls for items "at difficulty levels appropriate to TOPCIT's
five-tier competency scale", so difficulty stays modeled as an integer 1–5.
No document states the tier names or how an author picks one — that stays
open, and the enum-vs-integer and tier-naming question stays parked until
item-authoring work actually needs an answer.

PREPCIT.md SO1

::: d-head
[A6]{.d-id}

#### Account status is an enum with unnamed members — Deferred {#account-status-is-an-enum-with-unnamed-members .d-title}

:::

**Ping trigger:** revisit before or during any Admin-related activity
(student-account management specifically).

**Verdict for now:** retain the enum model with a placeholder set of members
— don't invent real member names yet. Admin student-account management lets
an admin "update account status" without ever naming the available states;
`User.status` in Part 4 stays modeled as an enum, gated on this.

SRS UC-5.3
:::
:::

::: {#diagram .section}

## Part 3 · The diagram

Full entity-relationship view

Attributes are trimmed to keys and defining fields for legibility; the
complete column list for each entity follows in Part 4. Drawn with D1, D2, D4,
D5, D6 resolved as above — `PracticeSession` reflects D4's one-session-table
decision, now shipped rather than assumed.

::: diagram-shell

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : "rotates"
    USER ||--o{ PRACTICE_SESSION : "performs"
    USER ||--o{ ITEM_RESPONSE : "submits"
    USER ||--o{ MASTERY_ESTIMATE : "has"
    USER ||--o| ROADMAP : "owns"
    USER ||--o{ PRACTICE_ITEM : "authors"
    USER ||--o{ ITEM_DRAFT : "submits"
    USER ||--o{ ITEM_DRAFT : "reviews"

    COMPETENCY_DOMAIN ||--o{ SYLLABUS_TOPIC : "groups"
    SYLLABUS_TOPIC ||--o{ SYLLABUS_TOPIC : "parent of"
    SYLLABUS_TOPIC ||--o{ PRACTICE_ITEM : "categorizes"
    SYLLABUS_TOPIC ||--o{ ITEM_DRAFT : "categorizes"
    SYLLABUS_TOPIC ||--o{ ROADMAP_ENTRY : "ranked as"
    SYLLABUS_TOPIC ||--o{ MASTERY_ESTIMATE : "scoped to"

    ITEM_DRAFT ||--o| PRACTICE_ITEM : "promotes to"
    PRACTICE_ITEM ||--o{ ITEM_TEST_CASE : "graded by"
    PRACTICE_ITEM ||--o| ITEM_EXPLANATION : "cached"
    PRACTICE_ITEM ||--o{ ITEM_RESPONSE : "answered in"

    PRACTICE_SESSION ||--o{ ITEM_RESPONSE : "contains"
    PRACTICE_SESSION ||--o| MOCK_EXAM_REPORT : "produces"
    PRACTICE_SESSION ||--o{ MASTERY_SNAPSHOT : "records"

    ITEM_RESPONSE ||--o| EXECUTION_RESULT : "judged by"

    ROADMAP ||--o{ ROADMAP_ENTRY : "orders"

    USER {
        uuid id PK
        citext email UK
        text password "nullable, A1 resolved"
        text google_id UK
        enum role
        enum status "D-A6 deferred"
        timestamptz email_verified_at
    }
    COMPETENCY_DOMAIN {
        uuid id PK
        text code UK
        text name
    }
    SYLLABUS_TOPIC {
        uuid id PK
        uuid domain_id FK
        uuid parent_id FK "D3 deferred"
        text code UK
        text reference_url
    }
    PRACTICE_ITEM {
        uuid id PK
        uuid topic_id FK
        uuid author_id FK
        uuid draft_id FK "nullable, provenance only"
        enum type
        smallint difficulty "A2 deferred"
        jsonb payload
        enum origin
    }
    ITEM_DRAFT {
        uuid id PK
        uuid topic_id FK
        enum type
        jsonb payload
        enum origin
        enum status
        uuid submitted_by_id FK
        uuid reviewer_id FK
        uuid promoted_item_id FK "UK, set on approval"
    }
    ITEM_TEST_CASE {
        uuid id PK
        uuid item_id FK
        text expected_output
        bool is_hidden "D7 deferred"
    }
    ITEM_EXPLANATION {
        uuid id PK
        uuid item_id UK
        text content "A4 confirmed"
    }
    PRACTICE_SESSION {
        uuid id PK
        uuid user_id FK
        uuid topic_id FK
        enum mode "D4 resolved"
        timestamptz started_at
    }
    ITEM_RESPONSE {
        uuid id PK
        uuid session_id FK
        uuid item_id FK
        text client_response_id UK "A5 confirmed"
        bool is_correct
        jsonb response_payload "D9 deferred, diagram rows"
    }
    EXECUTION_RESULT {
        uuid id PK
        uuid response_id UK
        bool all_passed
        jsonb per_test_case "D8 deferred"
    }
    MASTERY_ESTIMATE {
        uuid id PK
        uuid user_id FK
        uuid topic_id FK "unique with user_id, D2 resolved"
        float estimate
        int observation_count
    }
    MASTERY_SNAPSHOT {
        uuid id PK
        uuid user_id FK
        uuid session_id FK
        uuid topic_id FK "D2 resolved"
        float estimate
    }
    ROADMAP {
        uuid id PK
        uuid user_id UK
        int version
    }
    ROADMAP_ENTRY {
        uuid id PK
        uuid roadmap_id FK
        uuid topic_id FK
        int rank
        enum status
    }
    MOCK_EXAM_REPORT {
        uuid id PK
        uuid session_id UK
        numeric score_percent
        smallint readiness_estimate "A3 confirmed"
        smallint projected_score "A3 confirmed, 0-1000"
        jsonb per_domain_breakdown
    }
    REFRESH_TOKEN {
        uuid id PK
        uuid user_id FK
        text token_hash UK
        uuid replaced_by_id FK "D6 resolved"
    }
```

:::
:::

::: {#entities .section}

## Part 4 · Entity reference

Eighteen entities, grouped by owning module

Module ownership follows the boundaries in ARCHITECTURE.md §4 — each table
has exactly one owning module, and cross-module reads go through that
module's service rather than directly to the table.

::: module-band

### Syllabus taxonomy

[Content Bank]{.module-owner}
:::

Reference data, seeded rather than user-created. Everything else in the
system hangs off this spine: items are categorized by it, roadmap entries are
ordered by it, and — resolved by D2 — mastery is scoped to it.

::: e-head
[CompetencyDomain]{.e-model} [competency_domains]{.e-table} [[]{.dot
.settled}Documented]{.e-status .settled}
:::

::: e-body
Exactly two rows: Technology and Business/Strategy. This is the upper tier of
the two-tier adaptive routing structure, and the axis the Study Profile Radar
plots. Domain-level mastery is aggregated from `MasteryEstimate` on read
(D2) — this table never holds a mastery value itself.

::: tbl-scroll

| Column       | Type     | Key          | Notes                              |
| ------------ | -------- | ------------ | ---------------------------------- |
| id           | uuid     | [PK]{.k .pk} |                                    |
| code         | text     | [UQ]{.k .uq} | `TECHNOLOGY` · `BUSINESS_STRATEGY` |
| name         | text     |              | Display label                      |
| displayOrder | smallint |              | Fixes Radar axis order             |

:::
:::

::: e-head
[SyllabusTopic]{.e-model} [syllabus_topics]{.e-table} [[]{.dot
.open}Gated · D3]{.e-status .open}
:::

::: e-body
One row per nameable syllabus topic — simultaneously a Knowledge Map node, a
Roadmap entry target, an item category, and (per D2) the scope
`MasteryEstimate` attaches to. Whether this is one level or two (division →
topic) remains D3, deferred.

**Shipped flat, provisionally.** Phase 1 implementation omits `parentId`
entirely rather than shipping it as an unused nullable column — D3 is still
open, and a column with no code path exercising it is worse than no column.
If D3 resolves to a hierarchy, `parentId` is added then, not now.

::: tbl-scroll

| Column       | Type     | Key          | Notes                                                                                                  |
| ------------ | -------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| id           | uuid     | [PK]{.k .pk} |                                                                                                        |
| domainId     | uuid     | [FK]{.k .fk} | → CompetencyDomain                                                                                     |
| parentId     | uuid?    | [FK]{.k .fk} | Self-referencing. **Not in the shipped schema** — exists only if D3 resolves to a hierarchy [D3]{.ref} |
| code         | text     | [UQ]{.k .uq} | Official syllabus division code                                                                        |
| name         | text     |              | e.g. Network Security                                                                                  |
| referenceUrl | text     |              | Links out to the official syllabus. Design rule #4 forbids reproducing excerpts in-app                 |
| displayOrder | smallint |              |                                                                                                        |

:::
:::

::: module-band

### Identity and sessions

[Auth]{.module-owner}
:::

`User` is the only table currently in the schema, now with A1's nullable
password and Part 6's snake_case timestamp columns applied. `RefreshToken` is
now settled (D6): Redis keeps only ephemeral JWT revocation data, PostgreSQL
is durable rotation-chain storage.

::: e-head
[User]{.e-model} [users]{.e-table} [[]{.dot .settled}Extends shipped
table]{.e-status .settled}
:::

::: e-body
Password nullability (A1) is applied and live. The remaining new columns
below are still gated on their respective deferred decisions — none of them
have been added to `schema.prisma` yet.

::: tbl-scroll

| Column                | Type         | Key          | Notes                                                                                                         |
| --------------------- | ------------ | ------------ | ------------------------------------------------------------------------------------------------------------- |
| id                    | uuid         | [PK]{.k .pk} | Shipped                                                                                                       |
| email                 | citext       | [UQ]{.k .uq} | Shipped as `text`; citext avoids case-duplicate accounts                                                      |
| password              | text?        |              | bcrypt hash. Nullable — applied via migration `20260830100000_...` [A1]{.ref}                                 |
| googleId              | text?        | [UQ]{.k .uq} | OAuth subject. Not yet added                                                                                  |
| role                  | Role         |              | Shipped. OAuth sign-ups forced to STUDENT                                                                     |
| status                | UserStatus   |              | Admin-managed. Members undefined, deferred [A6]{.ref}                                                         |
| emailVerifiedAt       | timestamptz? |              | §9 requires verification before an account is fully active. Not yet added                                     |
| targetExamDate        | date?        |              | Onboarding step 1. Shipped — migration `20260907140106_...`. Backs the TOPCIT Countdown card                  |
| goalLevel             | smallint?    |              | Onboarding step 2, 1-5. Shipped alongside `targetExamDate`. CHECK-constrained (1-5), not a Prisma-native enum |
| studyGroup            | enum?        |              | Adaptive vs. control. Deferred [D10]{.ref}                                                                    |
| analyticsConsentAt    | timestamptz? |              | Gates inclusion in admin analytics. Deferred [D11]{.ref}                                                      |
| createdAt / updatedAt | timestamptz  |              | Shipped. Columns renamed to `created_at`/`updated_at` (Part 6)                                                |

:::
:::

::: e-head
[RefreshToken]{.e-model} [refresh_tokens]{.e-table} [[]{.dot .settled}Resolved
· D6]{.e-status .settled}
:::

::: e-body
Models the rotation chain §9 requires: each refresh issues a new token and
invalidates its predecessor, so `replacedById` makes reuse of a superseded
token detectable rather than merely expired. No longer gated — this is the
agreed shape.

::: tbl-scroll

| Column       | Type         | Key          | Notes                           |
| ------------ | ------------ | ------------ | ------------------------------- |
| id           | uuid         | [PK]{.k .pk} |                                 |
| userId       | uuid         | [FK]{.k .fk} | → User, cascade delete          |
| tokenHash    | text         | [UQ]{.k .uq} | Never the raw token             |
| replacedById | uuid?        | [FK]{.k .fk} | Self-referencing rotation chain |
| expiresAt    | timestamptz  |              |                                 |
| revokedAt    | timestamptz? |              | Set on rotation or logout       |
| createdAt    | timestamptz  |              |                                 |

:::
:::

::: e-head
[EmailVerificationToken]{.e-model} [email_verification_tokens]{.e-table}
[[]{.dot .settled}Documented]{.e-status .settled}
:::

::: e-body
Required by §9's registration-abuse mitigation. Single-use, short expiry, same
handling discipline as refresh tokens.

::: tbl-scroll

| Column    | Type         | Key          | Notes               |
| --------- | ------------ | ------------ | ------------------- |
| id        | uuid         | [PK]{.k .pk} |                     |
| userId    | uuid         | [FK]{.k .fk} | → User              |
| tokenHash | text         | [UQ]{.k .uq} |                     |
| expiresAt | timestamptz  |              |                     |
| usedAt    | timestamptz? |              | Enforces single use |

:::
:::

::: e-head
[PasswordResetToken]{.e-model} [password_reset_tokens]{.e-table}
[[]{.dot .open}Gated · D12 — high priority]{.e-status .open}
:::

::: e-body
Placeholder. §9 states the reset flow is unscoped; the shape here mirrors
`EmailVerificationToken` only because that is the discipline §9 says reset
tokens would need. Do not treat as designed, and do not start Auth-module
implementation without first resolving D12 — it is the one deferred decision
flagged high-priority precisely because it must be settled before Auth work
begins, not merely before this specific ticket.

::: tbl-scroll

| Column    | Type         | Key          | Notes  |
| --------- | ------------ | ------------ | ------ |
| id        | uuid         | [PK]{.k .pk} |        |
| userId    | uuid         | [FK]{.k .fk} | → User |
| tokenHash | text         | [UQ]{.k .uq} |        |
| expiresAt | timestamptz  |              |        |
| usedAt    | timestamptz? |              |        |

:::
:::

::: module-band

### Content bank

[Content Bank]{.module-owner}
:::

Target is at least 600 items across both domains. Every item is originally
authored against the official syllabus — design rule #2 forbids sourcing or
deriving from real TOPCIT exam items, and nothing in this schema should make
that provenance ambiguous. D1's resolution splits this module's table in two:
`practice_items` (below) holds only what's safe to serve; `item_drafts`
(next) holds everything not yet approved.

::: e-head
[PracticeItem]{.e-model} [practice_items]{.e-table} [[]{.dot
.settled}Resolved · D1]{.e-status .settled}
:::

::: e-body
The JSONB `payload` absorbs per-type structure — MCQ options and correct
index, coding prompt and language, diagram reference — exactly as §4
specifies. There is no review/approval `status` column here at all: a row
only exists in this table once it's approved, so status lives on
`ItemDraft` instead, before promotion. `draftId` is nullable and exists purely
for provenance — a human-authored item can be written directly here without
ever having been a draft, since design rule #3 mandates the review queue for
AI-drafted items specifically, not for every item.

Not modeled: a lifecycle/retirement status (e.g. active vs. retired). Nothing
in the decisions above calls for one, and the `Restrict` delete behavior on
`ItemResponse` (Part 5) already prevents an item with response history from
being deleted outright. If "retire without deleting" becomes a real Admin
requirement, that's a new column to propose, not something this resolution
silently added.

::: tbl-scroll

| Column                | Type        | Key                       | Notes                                                                                                                        |
| --------------------- | ----------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| id                    | uuid        | [PK]{.k .pk}              |                                                                                                                              |
| topicId               | uuid        | [FK]{.k .fk}              | → SyllabusTopic. Domain reached via the topic                                                                                |
| authorId              | uuid?       | [FK]{.k .fk}              | → User. The human author, or the admin who approved the draft. Nullable so Set-null (Part 5) can fire when the author leaves |
| draftId               | uuid?       | [FK]{.k .fk} [UQ]{.k .uq} | → ItemDraft. Null for items authored directly, not via review queue                                                          |
| type                  | ItemType    |                           | `MCQ` · `CODING` · `DIAGRAM`                                                                                                 |
| difficulty            | smallint    |                           | 1–5, deferred tier naming [A2]{.ref}                                                                                         |
| payload               | jsonb       |                           | Type-specific body                                                                                                           |
| origin                | ItemOrigin  |                           | `HUMAN_AUTHORED` · `AI_DRAFTED`. Makes design rule #3 auditable                                                              |
| referenceLessonUrl    | text?       |                           | Per-item override of the topic's link                                                                                        |
| createdAt / updatedAt | timestamptz |                           |                                                                                                                              |

:::
:::

::: e-head
[ItemDraft]{.e-model} [item_drafts]{.e-table} [[]{.dot
.settled}Resolved · D1]{.e-status .settled}
:::

::: e-body
New table, introduced by D1's resolution — replaces the previously-proposed
standalone `ReviewSubmission`. Under the separate-tables option, the review
workflow _is_ the draft's own lifecycle rather than a record pointing at a
shared item, so `status`, `submittedById`, `reviewerId`, `reviewNotes`,
`submittedAt`, and `reviewedAt` all live here. The workflow §8 describes has a
specific constraint worth encoding rather than merely documenting: _a second_
admin approves — `reviewerId ≠ submittedById` belongs in the schema as a
check constraint, implemented as `item_drafts_reviewer_not_submitter`.
**Correction from Phase 1 implementation:** `promotedItemId` on this table
is dropped — the earlier draft modeled the draft↔item link on both sides
(here, and as `PracticeItem.draftId`), which can disagree and creates a
circular FK. `PracticeItem.draftId` is the single owner of that link; a
promoted draft is found via the reverse relation, not a column here.

::: tbl-scroll

| Column                | Type         | Key          | Notes                                                                           |
| --------------------- | ------------ | ------------ | ------------------------------------------------------------------------------- |
| id                    | uuid         | [PK]{.k .pk} |                                                                                 |
| topicId               | uuid         | [FK]{.k .fk} | → SyllabusTopic                                                                 |
| type                  | ItemType     |              | `MCQ` · `CODING` · `DIAGRAM`                                                    |
| difficulty            | smallint     |              | 1–5, deferred tier naming [A2]{.ref}                                            |
| payload               | jsonb        |              | Type-specific body, same shape as PracticeItem's                                |
| origin                | ItemOrigin   |              | `HUMAN_AUTHORED` · `AI_DRAFTED`                                                 |
| referenceLessonUrl    | text?        |              | Per-item override of the topic's link                                           |
| status                | ReviewStatus |              | `PENDING` · `APPROVED` · `REJECTED`                                             |
| submittedById         | uuid?        | [FK]{.k .fk} | → User. Nullable so Set-null (Part 5) can fire when the submitting admin leaves |
| reviewerId            | uuid?        | [FK]{.k .fk} | → User. Null while pending. Check: ≠ submittedById                              |
| reviewNotes           | text?        |              | Rejection rationale                                                             |
| submittedAt           | timestamptz  |              |                                                                                 |
| reviewedAt            | timestamptz? |              |                                                                                 |
| createdAt / updatedAt | timestamptz  |              |                                                                                 |

**Not modeled: `promotedItemId`.** See the correction note above —
`PracticeItem.draftId` is the single owner of the draft↔item link.

:::
:::

::: e-head
[ItemTestCase]{.e-model} [item_test_cases]{.e-table} [[]{.dot
.open}Gated · D7]{.e-status .open}
:::

::: e-body
Exists only if D7 resolves against JSONB. `isHidden` is the argument for a
table: the student-facing item fetch can exclude hidden cases with a
where-clause instead of relying on the API layer to strip them. Points at
`PracticeItem` (an approved item), never at `ItemDraft`.

::: tbl-scroll

| Column         | Type     | Key          | Notes                                       |
| -------------- | -------- | ------------ | ------------------------------------------- |
| id             | uuid     | [PK]{.k .pk} |                                             |
| itemId         | uuid     | [FK]{.k .fk} | → PracticeItem, cascade delete              |
| stdin          | text     |              | Passed to Judge0                            |
| expectedOutput | text     |              |                                             |
| isHidden       | boolean  |              | Withheld from the student before submission |
| displayOrder   | smallint |              |                                             |

:::
:::

::: e-head
[ItemExplanation]{.e-model} [item_explanations]{.e-table} [[]{.dot
.settled}Confirmed · A4]{.e-status .settled}
:::

::: e-body
The cache the performance NFR calls for. One row per item, written on first
generation by AI Gateway. Note that AI Gateway is defined as having no
database access, so the write owner needs naming — the same gap as D8.

::: tbl-scroll

| Column      | Type        | Key                       | Notes                                                                |
| ----------- | ----------- | ------------------------- | -------------------------------------------------------------------- |
| id          | uuid        | [PK]{.k .pk}              |                                                                      |
| itemId      | uuid        | [UQ]{.k .uq} [FK]{.k .fk} | → PracticeItem. One-to-one                                           |
| content     | text        |                           | Generated explanation                                                |
| model       | text        |                           | Which model produced it — lets stale caches be invalidated per model |
| generatedAt | timestamptz |                           |                                                                      |

:::
:::

::: module-band

### Sessions, responses, mastery

[Progress Sync]{.module-owner}
:::

The highest-traffic tables in the system, and the ones carrying the
capstone's research contribution. `ItemResponse` is the canonical log —
mastery is always recomputed from it, never from a client-supplied number —
and D5's resolution confirms that PostgreSQL, not IndexedDB, is the
authoritative copy of everything in this module.

::: e-head
[PracticeSession]{.e-model} [practice_sessions]{.e-table} [[]{.dot
.settled}Resolved · D4]{.e-status .settled}
:::

::: e-body
Shipped as one table across all four modes (D4 resolved: option A). The
nullable columns are the cost of that choice: `topicId` applies only to
Study Area, `timeLimitSeconds` and `scorePercent` only to Mock Exam. D5 is
resolved (server-canonical, client cache) and does not change this table's
shape — it only confirms that this table, not IndexedDB, is authoritative.
Only the Study Area write path (session start/complete, driving the Study
Streak) and the Diagnostic write path (submit-and-complete in one call, via
`recordDiagnosticResponses`) are wired up so far — Zen/Mock Exam session
recording is a follow-up ticket. `ItemResponse` below has shipped (see
`docs/TO-RESOLVE.md` #38 for what's still deferred on it).

::: tbl-scroll

| Column           | Type          | Key          | Notes                                             |
| ---------------- | ------------- | ------------ | ------------------------------------------------- |
| id               | uuid          | [PK]{.k .pk} |                                                   |
| userId           | uuid          | [FK]{.k .fk} | → User                                            |
| mode             | SessionMode   |              | `DIAGNOSTIC` · `STUDY_AREA` · `ZEN` · `MOCK_EXAM` |
| topicId          | uuid?         | [FK]{.k .fk} | → SyllabusTopic. Study Area only                  |
| status           | SessionStatus |              | In-progress vs. submitted vs. abandoned           |
| timeLimitSeconds | int?          |              | Mock Exam only                                    |
| scorePercent     | numeric?      |              | Mock Exam only — percentage-scored per the SRS    |
| startedAt        | timestamptz   |              |                                                   |
| endedAt          | timestamptz?  |              |                                                   |

:::
:::

::: e-head
[ItemResponse]{.e-model} [item_responses]{.e-table} [[]{.dot
.settled}Documented]{.e-status .settled}
:::

::: e-body
The system's canonical record — confirmed as such by D5. Two timestamps
rather than one: `answeredAt` comes from the client's clock and can be hours
stale after offline practice, while `recordedAt` is when the server actually
received it. Ordering by the wrong one corrupts knowledge tracing.
`clientResponseId` is confirmed (A5) as the offline-replay idempotency key.

::: tbl-scroll

| Column              | Type        | Key          | Notes                                                                                      |
| ------------------- | ----------- | ------------ | ------------------------------------------------------------------------------------------ |
| id                  | uuid        | [PK]{.k .pk} |                                                                                            |
| sessionId           | uuid        | [FK]{.k .fk} | → PracticeSession                                                                          |
| userId              | uuid        | [FK]{.k .fk} | → User. Denormalized — mastery recompute scans by user, not session                        |
| itemId              | uuid        | [FK]{.k .fk} | → PracticeItem                                                                             |
| clientResponseId    | text        | [UQ]{.k .uq} | Unique with userId. Idempotency key for offline replay [A5]{.ref} — confirmed              |
| responsePayload     | jsonb       |              | Selected option, submitted code, or self-assessment [D9]{.ref} — deferred for diagram rows |
| isCorrect           | boolean?    |              | Nullable — diagram items are self-assessed, not graded                                     |
| countsTowardMastery | boolean     |              | False for coding and diagram — explicitly out of the MVP mastery model                     |
| timeSpentMs         | int         |              |                                                                                            |
| answeredAt          | timestamptz |              | Client clock — untrusted                                                                   |
| recordedAt          | timestamptz |              | Server clock — authoritative                                                               |

:::

Shipped shape (Progress Sync's response-log/BKT ticket) is a subset of the above: `id`,
`sessionId`, `userId`, `itemId`, `isCorrect`, `countsTowardMastery`, `recordedAt`.
`clientResponseId`/`responsePayload`/`timeSpentMs`/`answeredAt` aren't columns yet — no real
client exists to source them from (`responsePayload` was already gated on D9 regardless). See
`docs/TO-RESOLVE.md` #38.
:::

::: e-head
[ExecutionResult]{.e-model} [execution_results]{.e-table} [[]{.dot
.open}Gated · D8]{.e-status .open}
:::

::: e-body
Judge0's verdict, persisted. Execution Service cannot write this itself — it
has no database access by design — so the owning module needs naming. Kept
separate from `ItemResponse` so that a Mock Exam response can exist with its
result withheld from the student until submission.

::: tbl-scroll

| Column      | Type            | Key                       | Notes                                                                 |
| ----------- | --------------- | ------------------------- | --------------------------------------------------------------------- |
| id          | uuid            | [PK]{.k .pk}              |                                                                       |
| responseId  | uuid            | [UQ]{.k .uq} [FK]{.k .fk} | → ItemResponse                                                        |
| judge0Token | text?           |                           | Correlates with the queued submission                                 |
| allPassed   | boolean         |                           |                                                                       |
| perTestCase | jsonb           |                           | Retention scope undecided [D8]{.ref}                                  |
| status      | ExecutionStatus |                           | Includes an explicit queued state — §6 requires surfacing it past 10s |
| executedAt  | timestamptz?    |                           |                                                                       |

:::
:::

::: e-head
[MasteryEstimate]{.e-model} [mastery_estimates]{.e-table} [[]{.dot
.settled}Resolved · D2]{.e-status .settled}
:::

::: e-body
Current state, one row per student per topic — unique on `(userId, topicId)`.
Domain-level mastery is never stored here; it's aggregated from these rows on
read (see `CompetencyDomain`, above).

::: tbl-scroll

| Column           | Type        | Key          | Notes                                                     |
| ---------------- | ----------- | ------------ | --------------------------------------------------------- |
| id               | uuid        | [PK]{.k .pk} |                                                           |
| userId           | uuid        | [FK]{.k .fk} | → User                                                    |
| topicId          | uuid        | [FK]{.k .fk} | → SyllabusTopic. Unique with userId                       |
| estimate         | double      |              | 0–1 probability. Never accepted from a client             |
| observationCount | int         |              | Responses behind the estimate — drives confidence display |
| lastComputedAt   | timestamptz |              |                                                           |

:::
:::

::: e-head
[MasterySnapshot]{.e-model} [mastery_snapshots]{.e-table} [[]{.dot
.assume}Inferred]{.e-status .assume}
:::

::: e-body
The Study Profile Radar compares a student's current profile "against their
own prior baseline", and its precondition is having at least two data points.
A current-state-only table cannot answer that — history has to be retained
somewhere, and this is the smallest thing that does it. Also the source for
the pre/post comparison the pilot depends on. Scoped to topic per D2, same as
`MasteryEstimate`.

::: tbl-scroll

| Column     | Type        | Key          | Notes                                                      |
| ---------- | ----------- | ------------ | ---------------------------------------------------------- |
| id         | uuid        | [PK]{.k .pk} |                                                            |
| userId     | uuid        | [FK]{.k .fk} | → User                                                     |
| sessionId  | uuid?       | [FK]{.k .fk} | → PracticeSession. Null for the diagnostic baseline        |
| topicId    | uuid        | [FK]{.k .fk} | → SyllabusTopic                                            |
| estimate   | double      |              | Value at snapshot time                                     |
| isBaseline | boolean     |              | Marks the diagnostic-seeded row the Radar compares against |
| recordedAt | timestamptz |              |                                                            |

:::
:::

::: module-band

### Study roadmap

[Roadmap]{.module-owner}
:::

Re-ranked after every session. Versioning the roadmap rather than mutating
entries in place keeps "how did the plan change after this session"
answerable — which the research write-up may need.

::: e-head
[Roadmap]{.e-model} [roadmaps]{.e-table} [[]{.dot
.settled}Documented]{.e-status .settled}
:::

::: e-body
One active roadmap per student. Whether superseded versions are retained or
overwritten is a judgement call — retention shown here, at the cost of a
partial unique index rather than a plain one.

::: tbl-scroll

| Column               | Type        | Key          | Notes                                                |
| -------------------- | ----------- | ------------ | ---------------------------------------------------- |
| id                   | uuid        | [PK]{.k .pk} |                                                      |
| userId               | uuid        | [FK]{.k .fk} | → User                                               |
| version              | int         |              | Increments on each re-rank                           |
| isActive             | boolean     |              | Partial unique on (userId) where isActive            |
| generatedAt          | timestamptz |              |                                                      |
| triggeredBySessionId | uuid?       | [FK]{.k .fk} | → PracticeSession. Which session caused this re-rank |

:::
:::

::: e-head
[RoadmapEntry]{.e-model} [roadmap_entries]{.e-table} [[]{.dot
.settled}Documented]{.e-status .settled}
:::

::: e-body
One row per topic in the ordered sequence, weakest-first. `masteryAtGeneration`
records why a topic sat where it did — the ordering rationale, preserved.

::: tbl-scroll

| Column              | Type        | Key          | Notes                                  |
| ------------------- | ----------- | ------------ | -------------------------------------- |
| id                  | uuid        | [PK]{.k .pk} |                                        |
| roadmapId           | uuid        | [FK]{.k .fk} | → Roadmap, cascade delete              |
| topicId             | uuid        | [FK]{.k .fk} | → SyllabusTopic. Unique with roadmapId |
| rank                | int         |              | Position in the sequence               |
| status              | EntryStatus |              | Not started · in progress · completed  |
| masteryAtGeneration | double      |              | The estimate that produced this rank   |

:::
:::

::: module-band

### Mock exam reporting

[Roadmap / AI Gateway]{.module-owner}
:::

Generated after submission, never during. The per-item feedback suppression
that makes a Mock Exam a Mock Exam is enforced in Student API, not here — but
this table is what becomes visible the moment the attempt ends.

::: e-head
[MockExamReport]{.e-model} [mock_exam_reports]{.e-table} [[]{.dot
.settled}Documented]{.e-status .settled}
:::

::: e-body
One report per submitted Mock Exam session. Carries both places
`readinessEstimate` numbers appear in the system, per A3's resolution: the
5-level classification shown to the student, and the 0–1000 projected score
retained alongside it for analytics and future recalibration.

::: tbl-scroll

| Column             | Type        | Key                       | Notes                                                   |
| ------------------ | ----------- | ------------------------- | ------------------------------------------------------- |
| id                 | uuid        | [PK]{.k .pk}              |                                                         |
| sessionId          | uuid        | [UQ]{.k .uq} [FK]{.k .fk} | → PracticeSession where mode = MOCK_EXAM                |
| readinessEstimate  | smallint    |                           | 1–5 against TOPCIT's level scale [A3]{.ref} — confirmed |
| projectedScore     | smallint    |                           | 0–1000, TOPCIT's raw scale [A3]{.ref} — confirmed       |
| perDomainBreakdown | jsonb       |                           | Accuracy per competency domain                          |
| narrative          | text        |                           | AI-authored report body                                 |
| model              | text        |                           | Provenance, as with cached explanations                 |
| generatedAt        | timestamptz |                           |                                                         |

:::
:::
:::

### Simulation exam paper

::: e-head
[SimulationExam]{.e-model} [simulation_exams]{.e-table}
:::

::: e-body
One fixed paper (`id`, `name`, `createdAt`). Parent of its slots.
:::

::: e-head
[SimulationExamItem]{.e-model} [simulation_exam_items]{.e-table}
:::

::: e-body
One slot: `examId` (FK, cascade), `questionId` (FK to `Question`, restrict, unique so a question is
on at most one paper), `position` (>0), `points` (>0), `displayNumber` (the original TOPCIT question number, >0),
`partNumber` (1, 2, 3... for a part of a multi-part question, NULL for a single-part one; >0 when
set); unique `(examId, position)` and `(examId, displayNumber, partNumber)`, plus a partial unique
index on `(examId, displayNumber)` where `partNumber` is NULL. Every part is its own stored
question; the two numbers only group parts under one original number.

**Provenance:** simulation-set questions are real TOPCIT simulation material, the one sanctioned
exception to "no real exam items" (`CLOSED_DECISIONS.md`, 2026-11-24). They are kept out of the
original-authored bank by membership of this table: `POOL_QUESTION_FILTER` drops them from Zen,
targeted practice, counts and the Mock Exam pool, while id-based serve/grade reads still reach them.
:::

::: {#relationships .section}

## Part 5 · Relationships

Cardinality summary

Every foreign key in the model, with its delete behaviour. The cascade
choices are proposals — in particular, whether deleting a user erases their
response history or anonymizes it has research-integrity implications the
pilot may care about.

::: rel-shell

| Parent           | Card.    | Child           | On delete | Note                                                                                                                                                                 |
| ---------------- | -------- | --------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CompetencyDomain | 1 : N    | SyllabusTopic   | Restrict  | Seeded reference data                                                                                                                                                |
| SyllabusTopic    | 1 : N    | SyllabusTopic   | Restrict  | Self-referencing, only under D3                                                                                                                                      |
| SyllabusTopic    | 1 : N    | PracticeItem    | Restrict  | Never orphan an item                                                                                                                                                 |
| SyllabusTopic    | 1 : N    | ItemDraft       | Restrict  | Never orphan a draft                                                                                                                                                 |
| User             | 1 : N    | PracticeItem    | Set null  | Author leaving must not delete content                                                                                                                               |
| User             | 1 : N    | ItemDraft       | Set null  | Submitting admin leaving must not delete the draft (submittedById)                                                                                                   |
| User             | 1 : N    | ItemDraft       | Set null  | Reviewing admin leaving must not delete the draft (reviewerId); check reviewerId ≠ submittedById                                                                     |
| ItemDraft        | 1 : 0..1 | PracticeItem    | Set null  | Deleting a promoted draft must not delete the live item — provenance only. Implemented as `PracticeItem.draftId`, not `ItemDraft.promotedItemId` (Part 4 correction) |
| PracticeItem     | 1 : N    | ItemTestCase    | Cascade   | Meaningless without the item                                                                                                                                         |
| PracticeItem     | 1 : 0..1 | ItemExplanation | Cascade   | Cache, regenerable                                                                                                                                                   |
| User             | 1 : N    | RefreshToken    | Cascade   | Revoke on account deletion                                                                                                                                           |
| User             | 1 : N    | PracticeSession | Restrict  | Deliberate — see note above                                                                                                                                          |
| PracticeSession  | 1 : N    | ItemResponse    | Cascade   |                                                                                                                                                                      |
| PracticeItem     | 1 : N    | ItemResponse    | Restrict  | Retiring an item cannot rewrite history                                                                                                                              |
| ItemResponse     | 1 : 0..1 | ExecutionResult | Cascade   | Coding items only                                                                                                                                                    |
| User             | 1 : N    | MasteryEstimate | Cascade   | Derived — recomputable from responses                                                                                                                                |
| User             | 1 : N    | MasterySnapshot | Cascade   |                                                                                                                                                                      |
| User             | 1 : N    | Roadmap         | Cascade   | One active at a time                                                                                                                                                 |
| Roadmap          | 1 : N    | RoadmapEntry    | Cascade   |                                                                                                                                                                      |
| PracticeSession  | 1 : 0..1 | MockExamReport  | Cascade   | Mock Exam sessions only                                                                                                                                              |

:::
:::

::: {#conventions .section}

## Part 6 · Convention

Column naming, now enforced

::: callout
[]{.dot .settled}Fixed — snake_case columns confirmed and applied

CONVENTIONS.md §2 specifies snake_case database columns via Prisma's `@map`,
giving `competency_domain` and `difficulty_tier` as the examples. The
originally-merged migration did the opposite — it created `"createdAt"` and
`"updatedAt"` as camelCase columns, with `@@map("users")` applied to the
table but no `@map` on either column.

That was an omission in the provisioning work, caught while writing this
document, and it has now been corrected while only one table existed:
`schema.prisma`'s `User` model adds `@map("created_at")` and
`@map("updated_at")`, and migration
`20260830100000_user_password_nullable_and_snake_case` applies
`ALTER TABLE "users" RENAME COLUMN` for both — a rename in place, not a
drop-and-recreate, so no data is lost.

CONVENTIONS.md §2 has been updated to state plainly that this is enforced for
every table going forward, not just a documented preference: a PR that adds a
table without snake_case columns via `@map` should be rejected in review, the
same as any other Husky-adjacent convention. Everything in Part 3 and Part 4
of this document already follows the convention as written.
:::

Everything else in the model follows the documented conventions as written:
PascalCase singular Prisma models, snake_case plural tables via `@@map`, UUID
primary keys matching the shipped `User`, and `timestamptz` throughout.
:::

::: callout
[]{.dot .settled}Fixed — native uuid, citext, and timestamptz types confirmed and applied

Three more type-drift findings surfaced the same way as the snake_case one above, while `users`
was still the only table: the init migration created `id` and `email` as plain `text` and both
timestamps as `timestamp(3)` with no timezone, where this document's Part 3/4 specify `uuid`,
`citext`, and (per the note above) `timestamptz` throughout. Fixed in migration
`20260830120000_add_google_id` — `id` is `uuid` with a `uuid(7)` default, `email` is `citext`
(requiring a hand-added `CREATE EXTENSION IF NOT EXISTS citext;`, since Prisma 7.10.0 rejects the
datasource-level extension shortcut without a preview flag CONVENTIONS.md §9 avoids), and both
timestamps are `timestamptz(3)`, cast with an explicit `AT TIME ZONE 'UTC'` so existing values
aren't silently reinterpreted. `CONVENTIONS.md` §2 now states all three as standing conventions
for every table added from here on, not just `users`.
:::

::: callout
**Warning — never run `pnpm --filter @topsprep/db migrate:dev` against Neon dev or Neon prod**

This command is for the local Docker database only. If root `.env` is pointed at a Neon
connection string — `topsprep-dev` _or_ `topsprep-prod`, it makes no difference — `migrate:dev`
provisions a throwaway shadow database against whichever host `DIRECT_URL` names, and can prompt
to reset the target database outright the moment it detects drift. Against `topsprep-dev`, a
database other teammates may also have data in, that's a real way to lose someone else's work.
Against `topsprep-prod` it is not permitted under any circumstance.

Local Docker is exactly where `migrate:dev` belongs — resets there are cheap and yours alone.
Against either Neon target, use `pnpm --filter @topsprep/db migrate:deploy` instead. Full
connection procedure: `docs/instructions/DATABASE-CONNECTIONS.md`.
:::

::: {#absent .section}

## Part 7 · Deliberately absent

What this model does not contain, and why

- **No leaderboard, ranking, cohort, or peer-comparison table.** Design rule
  #1 forbids them permanently. The absence is structural: there is no table
  in this model from which a peer comparison could be assembled without
  adding one.
- **No table for real TOPCIT exam items.** Design rule #2.
  `PracticeItem.origin` and `ItemDraft.origin` record whether an item was
  human-authored or AI-drafted, and neither value admits a third
  possibility.
- **No syllabus excerpt storage.** Design rule #4 — redistribution rights
  are unverified, so `SyllabusTopic.referenceUrl` links out rather than
  reproducing text in-app. If rights are later confirmed, that becomes a
  schema change, deliberately.
- **No Faculty role.** Faculty are a non-account-holding secondary
  audience. `Role` stays at two members.
- **No session state, rate-limit counters, or JWT revocation list.** Those
  are Redis's, and Redis is not a source of truth for anything durable. D6
  is now resolved in favor of that boundary holding — refresh-token
  durability moved to PostgreSQL rather than Redis taking it on.
- **No shared `items` table with a status column.** D1 resolved against
  this explicitly — Content Bank's `practice_items` and Review Queue's
  `item_drafts` are separate tables, not one table two modules both read
  and write.
- **No domain-scoped `MasteryEstimate` row.** D2 resolved against this —
  domain-level mastery is always aggregated from topic-level rows on read,
  never separately stored.
- **No mastery contribution from coding or diagram responses.** Explicitly
  out of MVP scope. `ItemResponse.countsTowardMastery` makes the exclusion
  explicit in the data rather than implicit in the recompute logic — so
  that reversing it later is a one-line change, not an archaeology
  exercise.
- **No item-level "retired" / lifecycle status.** Not asked for by any
  resolved decision — see the note on `PracticeItem` in Part 4. Adding one
  is a future proposal, not something D1's resolution silently introduced.
  :::

Reviewed 2026-09-07. D1, D2, D4, D5, D6 decided; A1, A3, A4, A5 confirmed. D3,
D7–D12, A2, A6 remain deferred, each with the ping trigger stated in Parts 1–2
— revisit at the point each governs a table actually being built, not before.

Phase 1 implementation brought the schema from `User`/`Role` alone to `User`,
`CompetencyDomain`, `SyllabusTopic` (flat, D3 still open), `PracticeItem`,
`ItemDraft`, and `ItemExplanation` — deliberately stopping at Content Bank
rather than building every table this document proposes, since most of the
rest were gated behind still-open decisions. Applied via migrations
`20260830100000_user_password_nullable_and_snake_case`,
`20260830120000_add_google_id`, `20260830130000_syllabus_taxonomy`, and
`20260830140000_content_bank_review_queue`.

Phase 2 (this pass) resolves D4 (one session table, option A) and ships
`PracticeSession` — driving the Study Streak widget on the Student dashboard
and profile header. Applied via migration `20260907110931_practice_sessions`.
`item_responses`, `mastery_estimates`, the Judge0 and auth-token tables, and
everything else gated by D3/D7–D12/A6 remain out of scope for this phase.
:::
