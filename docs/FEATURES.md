# TOPSPREP — MVP Feature Reference

Condensed from `PREPCIT.md` (Software Proposal, Parts 2, 4, 6) and `PREPCIT-SRS.md`. For exact
wording of objectives, research questions, or references, go back to the source docs — this is a
quick-lookup table, not a replacement for them.

## Feature summary

| Feature                                              | What it does                                                                                                                                                                                                                                                                                                                                                                                                        | Key components                                                                               | Traces to                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Pre-Assessment (Diagnostic)**                      | Fixed set of 20 MCQ items (`content-bank/pre-assessment/pre-assessment.json`, not a random sample) establishing an initial per-domain mastery baseline for new users; diagram literacy shown as a Mermaid-rendered context block on an MCQ item, not free drawing. Renamed from "Diagnostic Placement Assessment" 2026-11-01 — routes are `/student/pre-assessment*`                                                | Frontend assessment flow; seeds Knowledge Map, Roadmap, and adaptive engine's starting state | Specific Objective 6                                                                                                 |
| **AI-Guided Study Roadmap**                          | Converts pre-assessment results into an ordered, prioritized topic sequence; re-ranks after every practice session as mastery estimates update                                                                                                                                                                                                                                                                      | Roadmap module (shared services); consumes mastery estimates from Progress Sync              | General Objective 5; Specific Objective 7; RQ on deep knowledge tracing + path generation (2025, Scientific Reports) |
| **AI-Adaptive Review Engine**                        | Knowledge-tracing model (Bayesian KT) estimating per-domain mastery from response history, fed by Zen/Study Area/Mock Exam alike; two-tier routing (domain-level — M1–M4, mastery-gap weighted, Zen only — then item-level: topic weighted the same way, then recency). No stored item-difficulty rating (`Question.difficulty` dropped 2026-10-31); no Technology-vs-Business/Strategy axis above domain (removed) | Progress Sync (mastery recompute + item-routing, `item-routing.util.ts`)                     | General Objectives 2, 5; Specific Objectives 2, 3; Wang et al. (2024); du Plooy et al. (2024)                        |
| **Knowledge Map**                                    | Node-graph visualization, per-competency-node mastery, color-coded by tier, updates immediately after each session                                                                                                                                                                                                                                                                                                  | Frontend visualization component (React Flow); self-referential only                         | General Objective 3; Specific Objective 4; "Designing an Intelligent Learning System" (2026)                         |
| **Study Profile Radar**                              | Radar chart comparing current competency-domain profile to the student's own prior baseline — never other users                                                                                                                                                                                                                                                                                                     | Frontend visualization component (Recharts); self-referential only                           | General Objective 3; Specific Objective 5; Zeng et al. (2024); mastery-goals literature (2016)                       |
| **Session History Log**                              | Every practice session saved server-side (`PracticeSession`/`QuestionResponse`); no local/IndexedDB storage since the 2026-11-03 online-only scope change; feeds Knowledge Map/Radar trend views                                                                                                                                                                                                                    | Progress Sync (DB) — app is online-only, no offline/PWA caching                              | Reliability NFRs (SRS)                                                                                               |
| **Admin Content & AI-Assisted Item Authoring Panel** | Content bank CRUD across all item types; AI drafts candidate items from a specified syllabus competency and routes them through a mandatory human review/approve/reject queue; student account management; aggregate analytics/reports                                                                                                                                                                              | Admin API + Content Bank + AI Gateway + Review Queue (shared services) + Admin web client    | General Objective 7; Specific Objective 1                                                                            |

## Review modes (part of the Student app, not separate MVP line items)

| Mode       | Purpose                                                                                                                                                    | Feedback timing                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Study Area | Scoped practice on one syllabus topic chosen from the Roadmap                                                                                              | Immediate, per item (answer + reference-lesson link + AI explanation)     |
| Zen Mode   | Unfiltered, endless, adaptively mixed practice across the whole syllabus                                                                                   | Immediate, per item, same as Study Area                                   |
| Mock Exam  | Timed, percentage-scored, full exam simulation using whatever item types the content bank currently holds (MCQ/short answer/descriptive/critical thinking) | Withheld during attempt; AI performance report generated after submission |

## Mock Exam rules (team decision, Oct 2026)

- Unlimited attempts (the weekly limit was removed 2026-10-31 — see CLOSED_DECISIONS.md); only one
  can be in progress at a time, and the student confirms before starting.
- Official TOPCIT structure every time: 75 items, 150 minutes, 1000 points — M1 21 items/365 pts,
  M2 19/265, M3 18/235, M4 17/135 — aiming at the official type mix with whatever types the
  question bank holds.
- Score: each subject's share of raw points earned × its official points → 0–1000 projected
  score → readiness level 1–5. Always an estimate from TOPSPREP's own items, never a real-exam
  prediction.

## Explicitly out of scope for MVP

- Coding, UML/Diagram, and Case Analysis item types (the old `PERFORMANCE` question type) —
  cut from the schema (confirmed 2026-11-03, reaffirming the 2026-10-31 cut). `execution/`
  (Judge0) and the draw.io embed stay in the codebase, retained on purpose for a future
  practice-compiler feature and a future diagramming-tool feature — see `CLOSED_DECISIONS.md`
  (DATABASE). Description and Critical Thinking are the two AI-rubric-graded types in scope now,
  through `ai-gateway/` (the AI returns per-criterion match percentages only; points are computed
  in code — see `docs/API-ENDPOINTS.md`, `POST /student/practice/sessions/:id/responses`).
- Faculty accounts/dashboard (faculty are an external, non-account-holding secondary audience).
- Peer comparison, leaderboards, or any social/competitive feature, anywhere, ever.
- In-app reproduction of official TOPCIT syllabus excerpts until redistribution rights are
  verified (link-out only until then).

## User roles

| Role    | Who                                     | Notes                                                                                                                        |
| ------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Student | BSIT/BSCS students preparing for TOPCIT | No special technical training assumed                                                                                        |
| Admin   | Content managers                        | Assumed working knowledge of the TOPCIT syllabus/competency framework; Google OAuth sign-ups default to Student, never Admin |

## Evaluation plan (for context, not a feature)

- Comparative pilot: adaptive-engine group vs. static-review control, ≥2-week review period.
- Practice-test performance: pre/post test, independent-samples t-test (or non-parametric
  equivalent).
- Self-efficacy/readiness: pre/post survey adapted from validated academic self-efficacy
  instruments.
- Usability: System Usability Scale (SUS), target ≥70, plus qualitative exit interviews —
  particularly on Knowledge Map / Study Profile Radar interpretability for non-technical users.
