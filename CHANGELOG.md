# Changelog

All notable changes to TOPSPREP are recorded here, newest first. Versions follow
[Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

- The project is **pre-1.0** — expect features to still be changing.
- Versions `0.1.0`–`0.7.0` were **assigned retroactively** (2026-10-27) from the merged-PR history.
  Each one is a git tag on the commit where that group of PRs landed (`v0.7.0` on `main` once
  `development` is merged in).
- `1.0.0` is planned for the **Pebble rebrand** release.

Each entry lists what a student or admin can now do, then the behind-the-scenes work.

**Contributing:** add user-facing changes under `[Unreleased]` in the same PR. Format rules and
the release process are in [`docs/RELEASING.md`](docs/RELEASING.md). `pnpm changelog:check`
validates this file in CI.

---

## [Unreleased]

### Student

- **The Library's question list now loads a page at a time** as you expand a topic, instead of stopping at the first 10 and needing a scroll-triggered load. (PR #119)

### Admin

- **Review queue questions now open on the page instead of a pop-up.** Back to list, Previous and Next let you step through the list, and after you approve or reject a question the next one opens. (PR #118)
- **Admins can now upload an image for a question's context block directly**, instead of hosting it elsewhere and pasting in a URL. (PR #119)
- **The Content Bank import now accepts XLSX files**, not just CSV, and importing the same file twice updates matching rows instead of duplicating them. (PR #119)
- **The Content Bank table and the Preview list now page through results with real Previous/Next buttons** instead of an accumulating "Show more" list, and the Preview list can now be searched (including by question ID) and filtered by Domain or Question Type. (PR #119)
- **Descriptive and critical thinking questions can now have a custom scoring rubric**, with five scoring levels and weighted criteria, for more consistent grading. (PR #119)

---

## [1.4.0] — 2026-12-10 — Fill-in-the-blank coding questions and a faster Content Bank

### Student

- **The study plan calendar is easier to read.** Today now shows in green, and the day you select gets a black border. (PR #113)
- **New fill-in-the-blank coding questions.** You type what belongs in each blank of a short piece of code, one box per blank, and each blank is checked on its own. (PR #115)
- **Every Practical Playground run and every Mock Exam now includes one fill-in-the-blank coding question**, as long as one is published. 14 new ones cover programming, data structures, testing, SQL, transactions, cryptography and networking. (PR #116)

### Admin

- The Content Bank now searches, filters, sorts and loads in pages on the server, so it stays quick as the question bank grows. (PR #114)
- Admins can select several questions in the Content Bank to move them to another status or delete them together, and download the filtered list as a CSV file. (PR #114)
- Admins and Admin reviewers can edit a published question from the Content Bank. It stays live, the change is recorded in the activity history, and the other admins are told. (PR #114)
- The Content Bank has a Preview mode that shows each question the way students see it in the Mock Exam, so layout problems are easy to spot. (PR #114)

## [1.3.0] — 2026-12-03 — Diagram sub-questions, safer Mock Exam submit and UML shapes

### Everyone

- **You can now type a full message in a pop-up box without it losing focus.** In "Report this question", the details box used to stop taking your typing after every letter, so you had to click it again. (PR #110)
- **You now stay signed in after closing your browser** on the same device, for up to 7 days of
  not signing out. Logging out still ends the session right away.
- **A new "Remember me" checkbox on the Student log-in page.** It's ticked by default; untick it on a
  shared computer and you're signed out as soon as the browser closes.

### Student

- **UML diagram questions now open the drawing editor with a short list of shapes.** Use case, class, sequence, activity and state questions list the shapes that diagram uses (use case diagrams get a system boundary box), and architecture questions such as deployment and component diagrams also get server, database, cloud and arrow shapes. (PR #111)
- **Older diagram questions now open the draw.io editor too.** Sub-questions such as "Draw the UML class diagram" in 51 existing questions used to show a text box. They now open draw.io, and the ones that asked for a drawing and an explanation at once were split into a drawing part and a written part. (PR #109)
- **A bad connection can no longer trap you in the Mock Exam.** Submit now sends any answer that could not be saved along with the submission, so the exam always goes through and those answers are still graded. A save that stalls is cancelled and retried after 15 seconds instead of hanging, and an answer the server refuses stops retrying instead of blocking Submit forever. (PR #108)
- **Questions that ask you to draw a diagram now open the draw.io editor, even when they are one part of a multi-part question.** A part such as "Draw the UML class diagram" shows the diagram editor under its Question 1 / Question 2 button, while written parts keep the textbox. This works in Practice, the Mock Exam and the TOPCIT Simulation Exam, and the diagram is graded against a model diagram.
- **The TOPCIT Simulation Exam now looks like the Mock Exam.** It uses the same exam screen, with
  every question of the paper in one list on the left, in paper order. (PR #104)
- **59 new Practical Playground diagram questions.** Every diagram type (use case, class, sequence,
  activity, state, ERD, flowchart and other diagrams) now has plenty of practice questions, each
  with a model diagram to compare against. (PR #106)
- **The TOPCIT Simulation Exam keeps the original question numbers (20 questions, 520 points).**
  Questions 9, 19 and 20 each have Question 1 / Question 2 / Question 3 buttons, with every
  sub-question's own text, points and answer box. The results group the sub-questions under their
  question with its subtotal. (PR #104)
- **Multi-part questions in the TOPCIT Simulation Exam now read like the Mock Exam.** Questions 9,
  19 and 20 show their main question once, with each sub-question's text and points above its own
  answer box, instead of repeating the main question for every part. Scoring is unchanged: every
  sub-question keeps its own points. (PR #105)
- **The TOPCIT Simulation Exam now counts questions by their original numbers everywhere.** The
  Review card ("1 of 20 answered"), Recent sessions and the results page (correct, missed, filters
  and "Question x of y") count Question 19 once, not once per part. A question counts as answered
  or correct only when all its parts are. Switching parts with the keyboard also keeps focus on the
  Part button when a diagram opens. (PR #104)
- **Multi-part questions now show each part under its Question 1 / Question 2 button.** The main
  question box keeps only the question and the "(2 subquestions)" label; each part's text appears
  above its own answer box, in the Mock Exam, the Simulation Exam and every practice mode. (PR #104)
- **A new TOPCIT Simulation Exam on the Practice page lets you sit one fixed paper.** Choose
  instant feedback or feedback at the end, and no time limit or a timer of 60 to 180 minutes. You
  get raw points out of the paper total, and you can resume an unfinished attempt. (PR #101)
- **Questions are easier to read, and revealing an answer now shows it.** Multi-part questions sit in
  one box, the Example block shows candidate words as chips and circled letters on a background, and
  Reveal and the review pages show the correct or model answer for each part. A question that
  asks for several attributes in one answer accepts them in any order. (PR #101)
- **A new Practical Playground on the Review page lets you practise design and coding tasks.** Draw
  a use case, class, sequence, activity, state, ERD or flowchart diagram on a real draw.io canvas,
  or write code, and get AI feedback against a model answer. Practical questions also show up in
  Zen Mode, targeted practice and the Mock Exam, where you still see nothing until you submit.
  (PR #92)
- **You can now review a submitted Mock Exam question by question**, with your answers, the correct
  answers and explanations, using the same review as Zen Mode. Open it from the Mock Exam result
  page or your Mock Exam history. The review stays locked until you submit.
- **Mock Exam answers are now saved far more reliably.** A failed save is retried automatically,
  your latest text is kept on your device until it is confirmed, and a banner tells you if any
  answer isn't saved yet, with a "Retry now" button. Submitting now waits for every answer to be
  saved first, so a last-second answer is never graded as blank.
- **Fewer Mock Exam answers are left ungraded.** Grading now retries when the AI service is briefly
  busy, and the result page says plainly what happened instead of a generic "AI is not available"
  message.
- **The Privacy tab now waits for your account details before showing a password form**, so a
  Google account no longer briefly (or wrongly) sees "Change password" instead of "Set a password".
  If the details can't load, you get a "Try again" button.
- **C and C++ compile errors now show the compiler message** instead of a "service unavailable"
  error. (PR #96)

### Admin

- **A sub-question can now be a drawn diagram.** In the Add/Edit question form, each sub-question has a "How the student answers" choice (written answer, or draw a class, use case, sequence, activity, state, ERD, flowchart or other diagram) and a draw.io editor for its model diagram.
- **You can now author and review practical questions.** Add a diagram or coding question with a
  model answer drawn on the canvas, filter the Content Bank by "Practical tasks", and see the model
  answer while reviewing. They still go through the normal review before students see them.
  (PR #92)

- **Admin reviewers can now use their Dashboard, notifications and Profile**, which failed to load
  before. They see question-bank figures and activity only, never student sign-ups or emails, and
  are notified when questions are added, sent for review, approved or rejected.
- **Admin reviewers' password reset emails now open the Admin app** instead of the Student app.

### Under the hood

- **Deploys now always apply new database migrations.** The migration step was reusing an old
  build, so a new migration could be skipped and break pages that read questions. (PR #97)
- **Groq is now the first-choice AI for grading, with Gemini as the automatic backup**
  (`GROQ_API_KEY`, `GROQ_MODEL`, `AI_PROVIDER_ORDER`). If Groq is rate-limited, down or gives an
  unusable reply, the same answer is graded by Gemini, so students don't see the switch. The
  "AI unavailable" notice only appears when both are out.
- AI grading retries quota, timeout and server errors with growing waits, shares one limit on
  concurrent and per-minute AI calls across all students (`AI_MAX_CONCURRENT_CALLS`,
  `AI_MAX_CALLS_PER_MINUTE`), and grades a multi-part answer in a single request instead of one per
  part. Autosave got its own higher rate limit.

## [1.2.2] — 2026-11-19 — Google sign-in and Terms fixes

### Student

- **Returning Google sign-ins now go to your dashboard** instead of through onboarding again
  (PR #85).
- **Signing in with Google now works if you'd started signing up by email but never verified it** —
  your account is linked and verified. If the email is already verified, you're asked to log in
  with your password, and signing up by email with a Google-only address now points you to Google
  (PR #85).
- **Accepting the Terms & Conditions is now saved to your account**, so you aren't asked again on
  another device (PR #85).

### Under the hood

- Added `users.terms_accepted_at`, backfilled for students who had already finished onboarding
  (PR #85).

---

## [1.2.1] — 2026-11-13 — Google passwords and onboarding fixes

### Student

- **Signed up with Google? You can now set a password** in Account → Privacy, so you can also log
  in with your email and password. (PR #83)
- Onboarding no longer sends you back to the start when saving your exam goal fails. Pebble tries
  again and shows an error if it still can't save. (PR #83)
- The Study Plan now shows the exam date you picked, instead of sometimes showing it a day off.
  (PR #83)
- The AI Grading Usage bar moved off the Dashboard. You still see it on the practice pages.
  (PR #83)

### Security

- Setting a password for a Google-only account works only while the account has no password, and
  signs out your other sessions. (PR #83)

## [1.2.0] — 2026-11-10

### Admin

- **The Review queue now works for real.** Approving, rejecting with a reason, editing and sending
  questions for review are saved, and the Activity tab shows the real history. Before, it showed
  sample questions and forgot every change on reload. (PR #77)
- Nobody can approve their own question or a question they edited last, in the Review queue or
  the Content Bank. Someone else has to check it. (PR #77)
- Fixed the Content Bank's **Show More** button and filters, which only ever saw the newest
  questions. Every question now loads, and search and filters cover the whole bank. (PR #77, #78)

## [1.1.0] — 2026-11-10

### Student

- **Library progress now shows only after you've practised a topic**, instead of showing a number
  before you've started. (PR #68)
- School suggestions on sign-up and Settings now appear while you type, and open again when you
  click the field. (PR #68)
- The Up Next illustration on the dashboard keeps a fixed size. (PR #68)
- Progress's Mock Exam score card now matches the Dashboard's score, and the Biggest gain panel
  always shows your real Mock Exam gain. (PR #71)

### Admin

- **Add Question can now attach an image** (like a UML diagram) or text, code or a table above
  the question. Questions you added before this change lost that context block when saved; it is
  now kept.
- Questions with a context block must refer to it as **[Context]**, like every question in the
  bank. The form tells you when it's missing.
- Description and Critical Thinking questions can be **split into sub-questions**, each with its
  own model answer, so each part is graded on its own.
- New **Save & add another with same context** button, for writing several questions (say, an MCQ
  and a Short Answer) about the same diagram or code without re-entering it.
- **Admin reviewers can now open the Content Bank and add questions** as Draft or Under review.
  Before, the page wouldn't load for them.
- View question and Review question now show the question's image, code or table.
- **Guided tours in the Admin app**: Dashboard, Content Bank, Review queue, User Management and
  the Add Question form each walk you through the page on your first visit. Replay one anytime
  with the new **?** button.
- Your name and email now show in the Admin app's profile menu.

### Mastery

- **Pre-Assessment results are weighted so they can't overstate your mastery.** (PR #71)
- **The Estimated TOPCIT Score is now split in two**: a Mock-Exam-only score, plus a separate Rough
  Practice Progress figure from your practice. (PR #71)

## [1.0.0] — 2026-11-09 — Pebble

### Everyone

- New public **Privacy Policy** page at /privacy, explaining what Pebble collects and how it's
  used. Anyone can open it without signing in.
- Fixed **Continue with Google** sending you back to the sign-in page instead of into Pebble.

### Admin

- Admins can now create Admin reviewer accounts from User Management's Create new user window.
- **Admin reviewers can now sign in to the Admin app.** Before, their account was treated like a
  student's and was turned away at sign-in.
- **The Admin app has the new Pebble look**: new sign-in screens, sidebar, dashboard, Content Bank,
  User Management and student profile pages, all of which work on phones too.
- New Settings page (Profile, Privacy and Settings tabs), reachable from the sidebar and the profile
  menu.
- Dark mode for the Admin app, switched on from Settings or the sign-in screen and remembered on
  each device.
- **New on the dashboard: student strengths and weaknesses.** See which modules and topics most
  students are weak or strong in (across everyone, never per student), filter by M1–M4, and spot
  weak topics with few questions.
- The dashboard's eight number cards are now three: Students, Question bank and Awaiting review.
  Every dashboard section shows a clear message and a Try again button if its data can't load.
- **View any question in the Content Bank** without leaving the page: the question, its correct
  answer, explanation and topic, in a pop-up.
- **Delete questions**, always after a "Delete this question?" check. Questions students have
  already answered can't be deleted, and the pop-up says why.
- **Move a question between Draft and Under review, or approve it.**
- **Admins are notified when another admin adds, imports, moves or deletes a question.** Clicking
  any notification opens its full message in a pop-up instead of leaving the page.

### Student

- **The email verification link now works.** Before, clicking it opened a page that didn't exist,
  so accounts stayed unverified and sign-in kept asking you to verify your email.
- **Sign-in now tells you exactly how long to wait** when you have tried too many times, instead
  of a vague "wait a few minutes".
- New accounts must verify their email before logging in; after signing up you're sent back to Log in with a reminder to check your inbox. Terms and setup now appear on your first login.
- The Dashboard's Up next card asks new students to set up their study plan (default: every day, 30 minutes).
- The Benchmark tab loads faster as more students join.
- Practice sessions and the Diagnostic Assessment have a new Draw tool for sketching over the question area. The Mock Exam now only has the Diagram tool.
- **Fixed: starting practice from a Study Plan lesson, the dashboard's Today's Mission card, or
  Progress's Biggest gain/Knowledge Map rows failed to open a session** (PR #58).
- **Knowledge Map refresh**: your goal level now shows under the center Overall node, each
  subject's chip shows its name instead of a Weak/Strong label, the legend is grouped into
  colored chips, and picking a section opens a Practice shortcut for its topics right below the
  map.

### Security

- Stronger protection for your account: the site now sends standard browser security headers, and each student's request limit is counted per account, so a whole classroom on one school network no longer shares a single limit.
- Login screen: if you didn't get the verification email, you can now request a new one with "Resend verification email".

## [0.7.0] — 2026-10-16 → 2026-10-18 — Accounts, profiles & password recovery

Students can recover their own accounts, admins can manage profiles, and written answers now count toward mastery.

### Student

- Forgot-password and reset-password pages (shared screens, PR #44).
- Silent token refresh — students are no longer logged out after 1 hour.
- Device-level Terms & Conditions acceptance tracking.
- Change-password flow with clear error messages.

### Admin

- Admin profile view/edit endpoints and a single-user profile endpoint.
- Admin user creation endpoint (first/last name fields split).
- Admin password-reset links now go to the Admin app, not the Student app.
- Content Distribution card is scrollable/responsive and handles duplicate topic names.

### Mastery

- **Description and Performance rubric scores now count toward mastery** (PR #43). Previously only
  MCQ and short-answer results fed the mastery estimate.

### Security

- Cross-app login handoff via URL fragments (Student ⇄ Admin).
- Refresh-token session-chain tracking and atomic token claiming (safer rotation).

### Under the hood

- `useSessionIdentity` hook for hydration-safe identity reads.
- Docs updated for the Pebble rebrand; SRS diagrams and official TOPCIT standards added.

## [0.6.0] — 2026-10-15 → 2026-10-16 — Deployment

The app goes live, with production and dev environments that deploy themselves.

### Under the hood

- Production stack for the API and self-hosted Judge0 (PR #35).
- Auto-deploy to production on merge to `main`, with a separate Vercel token per project
  (PR #37).
- Separate **dev environment** deployed from the `development` branch (PR #39).
- Fixes: workspace packages build before `vercel build` (PR #38); public app URLs set at deploy
  time instead of pulling sensitive vars (PR #41).
- Root README with project overview and setup guide.

## [0.5.0] — 2026-10-14 → 2026-10-15 — Notifications & question-bank import

In-app notifications for students and admins, and bulk import for every question type.

### Student

- **In-app notifications** — the header bell polls, opens, and marks notifications read; items are
  clickable (PR #32).
- Roadmap ⇄ Concepts tab navigation.
- Study-plan sessions route by topic.
- "Zen Mode" exit button renamed **Finish Session**.

### Admin

- Live notification bell on every admin page, showing the full week of platform activity.
- **Bulk question import** for Short Answer, Description, Coding (with test-case builder),
  Diagram (with reference-diagram upload), and Case Analysis (PR #33).
- AI-assisted short-answer grading with rubric scoring.
- Expanded syllabus taxonomy (SQL-injection subtopic, extended C++).

### Under the hood

- New `Notification` table, notification rules, and student/admin notification routes.
- Current question-bank breakdown added to the PREPCIT proposal.

## [0.4.0] — 2026-09-30 → 2026-10-13 — Mastery tracking & item types

Mastery tracking arrives, along with every TOPCIT question type in the Content Bank.

### Student

- **Bayesian mastery tracking and Knowledge Map** (PR #27).
- Export Mock Exam results as a PDF (PR #26).
- Sign-up form: first/last name, live password-requirement checklist, inline feedback
  (PR #25, #29, #30).
- Concepts moved to its own sidebar page; study-plan tabs removed (PR #31).

### Admin

- Admin registration details page.
- Question modal gains context fields and fixed rubrics.
- **New content-bank item types** (PR #28): formalized MCQ schema, Short Answer (Identification +
  Written), Description, and Performance (Coding via Judge0 + AI, Diagram, Case Analysis).
- Cascading taxonomy selector, searchable Topic filter, real syllabus taxonomy seeded.
- MCQ import script for the question-bank spreadsheet.

## [0.3.0] — 2026-09-15 — Practice & Mock Exam UI, AI explanations, auth hardening

Practice and Mock Exam screens, AI explanations, and a hardened sign-in.

### Student

- Mock Exam UI (shell, question panels, sidebar) plus Practice/Zen templates for MCQ, Short
  Answer, Diagramming and Programming (PR #20).
- Live draw.io diagram canvas; Mock Exam **Run** wired to Judge0 with redacted results; wider
  code editor with expand toggle.
- **AI explanations** in the Reveal Answer panels (new AI Gateway module, Gemini-backed).
- Refreshed Study Plan UI and password visibility toggle (PR #21).
- Forgot-password / reset-password backend (PR #23), with the user-enumeration timing leak closed.

### Security

- Refresh-token rotation via `/auth/refresh` (PR #22).
- CSRF protection and exchange-code handoff on Google OAuth; rate limits on OAuth routes.
- Distinct JWT secrets with token-type claim; fail-safe revocation checks on Redis outage.
- Cost-aware rate limit on run-code; API rejects malformed/nonexistent IDs.
- Student profile and password update; editable exam goal.

## [0.2.0] — 2026-09-07 → 2026-09-09 — Code execution, streaks & countdown

Run code with Judge0, keep a study streak, and count down to exam day.

### Student

- **Study Streak** and profile endpoints; practice-session lifecycle (sessions now complete on
  every exit path, including hard closes) (PR #17).
- **TOPCIT Countdown** with persisted exam date and goal level; dashboard polls every 60s
  (PR #18).

### Admin

- Toast notification system (Admin and Student apps), with countdown bar and pause-on-hover.
- **CSV import** for Content Bank questions (PR #16).

### Under the hood

- Self-hosted **Judge0** execution module and run-code endpoint (PR #15).
- Redis-backed **rate limiting**, per-IP and per-account, fail-open on Redis errors (PR #19).
- `PracticeSession` table and enums.

## [0.1.0] — 2026-08-27 → 2026-09-06 — Foundation

The first build: sign-in, onboarding, and the student and admin dashboards.

### Everyone

- Turborepo monorepo: `apps/student`, `apps/admin`, `apps/api`, shared `ui` / `types` / `db`
  packages; Husky, commitlint, lint-staged, and a GitHub Actions CI pipeline.
- Landing page, shared sign-in/sign-up screen, official brand icons, favicons and PWA manifest
  (PR #3).
- Auth: Student registration, email/password login, Google OAuth (Student only), JWT sessions,
  Redis-backed logout/revocation, typed env config (PR #4, #7, #14).
- NestJS modular monolith; Prisma 7 + PostgreSQL (local Docker and Neon), data model for users,
  practice items, drafts, and the competency/topic taxonomy (PR #2, #5).

### Student

- Onboarding wizard (exam date → goal level → pre-test) and role-based route guarding (PR #6).
- Dashboard, Study Plan, Practice Area, Study Session page, Profile page, shared notification
  panel (PR #11, #13).

### Admin

- Dashboard, User Management and Content Bank pages (PR #8, #10).
- Student/Admin dashboard API endpoints wired to real auth (PR #9).

[Unreleased]: https://github.com/rrraine/topsprep/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/rrraine/topsprep/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/rrraine/topsprep/compare/v1.2.2...v1.3.0
[1.2.2]: https://github.com/rrraine/topsprep/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/rrraine/topsprep/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/rrraine/topsprep/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/rrraine/topsprep/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/rrraine/topsprep/compare/v0.7.0...v1.0.0
[0.7.0]: https://github.com/rrraine/topsprep/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/rrraine/topsprep/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/rrraine/topsprep/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/rrraine/topsprep/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/rrraine/topsprep/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/rrraine/topsprep/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/rrraine/topsprep/releases/tag/v0.1.0
