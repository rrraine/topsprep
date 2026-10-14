# TOPSPREP — MVP Feature Reference

Condensed from `PREPCIT.md` (Software Proposal, Parts 2, 4, 6) and `PREPCIT-SRS.md`. For exact
wording of objectives, research questions, or references, go back to the source docs — this is a
quick-lookup table, not a replacement for them.

## Feature summary

| Feature                                              | What it does                                                                                                                                                                                                                           | Key components                                                                                                                                                            | Traces to                                                                                                            |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Diagnostic Placement Assessment**                  | Short (15–25 item), all-MCQ mini-exam establishing an initial per-domain mastery baseline for new users; diagram-literacy tested as pseudocode-to-diagram matching, not free drawing                                                   | Frontend assessment flow; seeds Knowledge Map, Roadmap, and adaptive engine's starting state                                                                              | Specific Objective 6                                                                                                 |
| **AI-Guided Study Roadmap**                          | Converts diagnostic results into an ordered, prioritized topic sequence; re-ranks after every practice session as mastery estimates update                                                                                             | Roadmap module (shared services); consumes mastery estimates from Progress Sync                                                                                           | General Objective 5; Specific Objective 7; RQ on deep knowledge tracing + path generation (2025, Scientific Reports) |
| **AI-Adaptive Review Engine**                        | Knowledge-tracing model (Bayesian KT or logistic/IRT) estimating per-domain mastery from response history; two-tier routing (domain-level: Technology vs. Business/Strategy + item-level difficulty)                                   | Progress Sync (mastery recompute) + item-routing logic (module ownership still open — see `docs/ARCHITECTURE.md` §4); drives Zen Mode difficulty/mix and Roadmap ordering | General Objectives 2, 5; Specific Objectives 2, 3; Wang et al. (2024); du Plooy et al. (2024)                        |
| **Knowledge Map**                                    | Node-graph visualization, per-competency-node mastery, color-coded by tier, updates immediately after each session                                                                                                                     | Frontend visualization component (React Flow); self-referential only                                                                                                      | General Objective 3; Specific Objective 4; "Designing an Intelligent Learning System" (2026)                         |
| **Study Profile Radar**                              | Radar chart comparing current competency-domain profile to the student's own prior baseline — never other users                                                                                                                        | Frontend visualization component (Recharts); self-referential only                                                                                                        | General Objective 3; Specific Objective 5; Zeng et al. (2024); mastery-goals literature (2016)                       |
| **Practical Task Practice Module — Coding**          | In-browser code editor + self-hosted Judge0 sandbox; automated pass/fail grading against predefined test cases                                                                                                                         | Monaco Editor (frontend) + Execution Service (backend-invoked, Judge0 client)                                                                                             | General Objective 6; Specific Objective 9                                                                            |
| **Practical Task Practice Module — Diagramming**     | Embedded draw.io/diagrams.net editor for ER, class, sequence, use case, activity diagrams, and flowcharts; AI-rubric-graded against a model answer (draw.io XML condensed to Mermaid first)                                            | draw.io embed (frontend) + `content-bank/` grading via AI Gateway                                                                                                         | General Objective 6                                                                                                  |
| **Session History Log**                              | Every practice session auto-saved locally (domain accuracy, items attempted, time, date); feeds Knowledge Map/Radar trend views; persists across browser restarts                                                                      | IndexedDB / PWA persistence                                                                                                                                               | Reliability NFRs (SRS)                                                                                               |
| **Admin Content & AI-Assisted Item Authoring Panel** | Content bank CRUD across all item types; AI drafts candidate items from a specified syllabus competency and routes them through a mandatory human review/approve/reject queue; student account management; aggregate analytics/reports | Admin API + Content Bank + AI Gateway + Review Queue (shared services) + Admin web client                                                                                 | General Objective 7; Specific Objective 1                                                                            |

## Review modes (part of the Student app, not separate MVP line items)

| Mode       | Purpose                                                                        | Feedback timing                                                           |
| ---------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Study Area | Scoped practice on one syllabus topic chosen from the Roadmap                  | Immediate, per item (answer + reference-lesson link + AI explanation)     |
| Zen Mode   | Unfiltered, endless, adaptively mixed practice across the whole syllabus       | Immediate, per item, same as Study Area                                   |
| Mock Exam  | Timed, percentage-scored, full exam simulation incl. real Judge0/draw.io tasks | Withheld during attempt; AI performance report generated after submission |

## Mock Exam rules (team decision, Oct 2026)

- One attempt per calendar week (Monday–Sunday, Asia/Manila), counted when it starts; the student
  confirms before starting.
- Official TOPCIT structure every time: 75 items, 150 minutes, 1000 points — M1 21 items/365 pts,
  M2 19/265, M3 18/235, M4 17/135 — aiming at the official type mix with whatever types the
  question bank holds.
- Score: each subject's share of raw points earned × its official points → 0–1000 projected
  score → readiness level 1–5. Always an estimate from TOPSPREP's own items, never a real-exam
  prediction.

## Explicitly out of scope for MVP

- ~~Descriptive/essay free-response items~~ and ~~automated diagram grading~~ — **moved into
  scope (team decision, Oct 2026)** per the TOPCIT Question Types spec: Description, Case
  Analysis, UML/Diagram, and Coding are AI-rubric-graded through `ai-gateway/` (the AI returns
  per-criterion match percentages only; points are computed in code — see
  `docs/API-ENDPOINTS.md`, `POST /student/practice/sessions/:id/responses`).
- Feeding Description/Performance (coding, diagram, case analysis) scores into the
  knowledge-tracing mastery score — graded, stored, and shown, but not part of the BKT model (only
  MCQ/short-answer are) — open measurement question, flagged as future work.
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
