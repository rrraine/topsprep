# Pebble Student App — Video Walkthrough Script

**Length:** about 10–12 minutes. **Format:** screen recording with voice-over (1080p, browser at 100% zoom).
**Before recording:** use a clean demo student account and a second account that already has practice history (for the Progress, Roadmap and Benchmark scenes). Do not show real passwords or emails on screen. Close other tabs and turn on Do Not Disturb.

Each scene has **SHOW** (what is on screen) and **SAY** (voice-over). Times are targets.

---

## Scene 1 — Intro (0:00–0:30)

**SHOW:** Landing/sign-in page of the Student app.
**SAY:** "This is Pebble, an AI-adaptive web app that helps Filipino BSIT and BSCS students review for the TOPCIT exam. In this walkthrough I'll follow a student from sign-up to a full mock exam. Pebble is a progressive web app, so it can be installed, and it works online."

## Scene 2 — Sign up and email verification (0:30–1:30)

**SHOW:** Sign-up tab. Fill in name, email, password. Submit. Show the "please verify your email" screen. Open the verification email and click the link. Show the "email verified" confirmation page.
**SAY:** "New students register with an email and password, or sign in with Google. Before they can sign in, they verify their email. The link in the email is single-use, so it can't be reused."

## Scene 3 — Sign in and rate limiting (1:30–2:00)

**SHOW:** Sign in with the verified account. (Optional, pre-recorded: enter a wrong password until the limit message appears, showing the exact wait time.)
**SAY:** "Sign-in is protected. After 5 failed attempts the account is locked for 15 minutes, and the message tells the student exactly how long to wait."

## Scene 4 — Onboarding (2:00–2:45)

**SHOW:** The onboarding wizard: study goal and exam date, then the school and region step. Type a partial school name (for example "cebu inst") and show the suggestion list narrowing. Pick one. Choose a region.
**SAY:** "On first sign-in the student sets a study goal and exam date, then picks a school and region. The school field suggests matches as you type. If a school isn't listed, the typed name is kept and sent to an admin for review."

## Scene 5 — Pre-assessment (2:45–4:00)

**SHOW:** Start the pre-assessment. Answer 2–3 questions (show an "I don't know" choice), then skip ahead (cut) to the end. Show the result by M1–M4 domain, then the review screen with explanations.
**SAY:** "The pre-assessment is a 20-question diagnostic with questions from the four TOPCIT modules: Software Development, Data Management, System Architecture and Information Security, and IT Business. It's single-answer, with an 'I don't know' option. It can be taken once. The result gives a starting point for each module, and the review shows the right answer and an explanation for every question."

## Scene 6 — Dashboard (4:00–5:15)

**SHOW:** Dashboard. Point to: the Up Next card (click the arrows to show the slides, including the study plan and diagnostic prompts), the exam countdown, the Focus area / Study radar / Benchmark tabs, and the Week / Month / Goal card.
**SAY:** "The dashboard is the home screen. Up Next suggests the single most useful next activity. The countdown shows days to the exam. Focus area lists the weakest subtopics, and the study radar compares the student only with their own history. The Benchmark tab shows an aggregate percentile only, never another student's name or score."

## Scene 7 — Study Plan and Roadmap (5:15–6:00)

**SHOW:** Open Study Plan and set daily study time. Then open Roadmap and show the ranked topics with the reason for each.
**SAY:** "The study plan sets how much time the student has each day. The roadmap ranks topics by how much each would help, and gives a short reason for each recommendation."

## Scene 8 — Library (6:00–6:45)

**SHOW:** Library with the new account: all percentages at 0%. Open a domain, a section, and a subtopic; show the question list and search. Switch to the account with history and show the percentages and the last result (correct/wrong) on questions.
**SAY:** "The Library holds the whole question bank, organized by the TOPCIT syllabus. For a new student everything starts at zero. Progress appears only after they practise a topic."

## Scene 9 — Practice: Zen Mode and Targeted (6:45–8:15)

**SHOW:** Practice page. Start Zen Mode: answer two questions; show immediate feedback and the explanation. Then start a Targeted session from a Library subtopic or a roadmap topic. End a session and open the results page: score, per-topic change, and per-question review.
**SAY:** "Practice has two kinds of sessions. Zen Mode adapts the difficulty and topic mix to the student as they go. Targeted practice focuses on one topic. After each answer, the student sees the explanation. At the end, the results page shows how each topic moved and lets them review every question."

## Scene 10 — Mock Exam (8:15–9:45)

**SHOW:** Practice → Mock Exam. Start an attempt. Show the timer and question navigation. Answer one or two questions. Show that no answers or explanations appear. (Cut.) Submit and show the result page with the score and readiness estimate.
**SAY:** "The Mock Exam follows the official TOPCIT paper format: 75 items, 1000 points. During the attempt there is no feedback, no answer key and no explanations. Progress is autosaved. After the student submits, they get a score and a readiness estimate against TOPCIT's five levels, and can review every answer."

## Scene 11 — Progress (9:45–10:15)

**SHOW:** Progress page: knowledge map, study profile radar, change since the baseline from the pre-assessment.
**SAY:** "Progress shows how mastery changes over time, always compared with the student's own earlier results."

## Scene 12 — Account and notifications (10:15–11:00)

**SHOW:** Notification bell (open it). Profile menu → Account: Profile, Study Goal, Settings, Privacy. Show a small edit and save. Then show Changelog.
**SAY:** "The bell shows in-app notifications. In Account, students manage their profile and school, study goal, settings and privacy. The changelog lists what's new in plain language."

## Scene 13 — Closing (11:00–11:20)

**SHOW:** Dashboard, then the sign-out.
**SAY:** "That's the Pebble student experience: a diagnostic, a personal roadmap, adaptive practice, and a full mock exam, with no leaderboards or peer comparison. Thank you for watching."

---

## Recording checklist

- [ ] Fresh demo account for scenes 2–8; a second account with history for scenes 6, 8, 11.
- [ ] Pre-assessment and mock exam: cut the waiting time in editing, but show the first question and the result.
- [ ] Hide the address bar's saved passwords, emails and the browser's autofill suggestions.
- [ ] Confirm the live URL is visible in the address bar at least once (needed for the deployment screenshot in the project documentation).
- [ ] After recording, upload the video and paste its link into the `[TEAM TO PROVIDE: Demo video link]` placeholder in `docs/Final_Project_Documentation.pdf` (rebuild with `python -I docs/_build/build.py`).

## Notes for the presenter

- The Benchmark tab is the project's single approved exception to "no peer comparison": it shows aggregate numbers only. Say so if asked.
- Items are original and authored against the TOPCIT syllabus; AI-drafted items go through admin review before they go live.
- The scene order assumes a first-time student. Adjust the times if you cut scenes 3 and 11.
