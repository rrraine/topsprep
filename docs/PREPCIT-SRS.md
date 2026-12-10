<!-- Generated alongside docs/PEBBLE SRS.docx — keep the two in sync. -->

**CEBU INSTITUTE OF TECHNOLOGY – UNIVERSITY**

COLLEGE OF COMPUTER STUDIES

# Software Requirements Specifications for Pebble

_An AI-Adaptive Web App Reviewer for TOPCIT Certification Preparation_

## Revision History

| Ver. |       Date       | Changes                                                                                                                                                   | Reason                                                                                                        |      Author      |
| :--: | :--------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | :--------------: |
| 1.0  | August 21, 2026  | Initial SRS draft covering all MVP functional and non-functional requirements.                                                                            | Baseline requirements for the capstone MVP.                                                                   | Development Team |
| 2.0  | October 17, 2026 | Renamed to Pebble. Updated to match the built system, simplified the wording, redrew all diagrams, and added future requirements.                         | Product rebrand, and design changes made during implementation.                                               | Development Team |
| 2.1  | December 7, 2026 | Added §3.5 (requirement changes from MVP validation). Removed email verification and Content Bank question editing from §3.4, because both are now built. | Findings from the MVP validation (November 14–18, 2026), and features delivered in releases v1.0.0 to v1.3.0. | Development Team |

## 1. Introduction

### 1.1. Purpose

This document describes what Pebble (formerly TOPSPREP) does and the rules it must follow. Pebble is a web app that helps Filipino BSIT/BSCS students review for the TOPCIT exam. It is written for the development team, our adviser, and the evaluation panel, so everyone agrees on what the system includes.

### 1.2. Scope

Pebble has two web apps, one for students and one for admins, that share one backend and one database. It covers the whole review journey: setting a goal, taking a pre-test, following a personal study plan, practicing, taking weekly mock exams, and tracking progress. Admins manage questions and student accounts. Main features:

- Sign-up, log-in, and password reset (email and password, or Google)
- Onboarding: exam date, goal level, and a short pre-test
- Study Roadmap: a personal, ranked study plan
- Adaptive practice engine based on Bayesian Knowledge Tracing
- Three review modes: Study Area, Zen Mode, and Mock Exam
- Coding (Judge0) and diagramming (draw.io) practice, graded with an AI rubric
- Student dashboard, Knowledge Map, Study Profile Radar, and Recent Sessions
- In-app notifications
- Admin panel: Content Bank, User Management, and dashboard

Features planned for later are listed in Section 3.4, Future Requirements.

### 1.3. Definitions, Acronyms and Abbreviations

| Term                 | Meaning                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **TOPCIT**           | Test of Practical Competency in ICT. The exam Pebble helps students prepare for.                                                       |
| **CHED**             | Commission on Higher Education. It runs TOPCIT in the Philippines.                                                                     |
| **M1–M4**            | The four TOPCIT subjects: M1 Software Development, M2 Data Management, M3 Systems Architecture & Information Security, M4 IT Business. |
| **Mastery estimate** | Pebble's estimate (0–100%) of how well a student knows a topic.                                                                        |
| **BKT**              | Bayesian Knowledge Tracing. The method Pebble uses to update mastery after each answer.                                                |
| **Readiness level**  | The TOPCIT level (1–5) estimated from a Mock Exam score (0–1,000).                                                                     |
| **Rubric**           | A scoring guide. The AI uses it to grade written, diagram, and coding answers.                                                         |
| **MCQ**              | Multiple-choice question.                                                                                                              |
| **PWA**              | Progressive Web App. A website that can be installed like an app.                                                                      |
| **JWT**              | JSON Web Token. The signed token that proves a user is logged in.                                                                      |
| **RBAC**             | Role-Based Access Control. Students and admins can only use their own pages.                                                           |
| **Judge0**           | An open-source tool that runs student code safely.                                                                                     |
| **draw.io**          | An open-source diagram editor built into Pebble.                                                                                       |
| **Gemini**           | Google's AI model. Pebble uses it for explanations, grading, and reports.                                                              |
| **SUS**              | System Usability Scale. A standard usability survey.                                                                                   |
| **SRS**              | Software Requirements Specification (this document).                                                                                   |

### 1.4. References

- _Wang, X., Huang, R., Sommer, M., Pei, B., Shidfar, P., Rehman, M. S., Ritzhaupt, A. D., & Martin, F. (2024). The efficacy of artificial intelligence-enabled adaptive learning systems from 2010 to 2022 on learner outcomes: A meta-analysis. Journal of Educational Computing Research._
- _du Plooy, E., Casteleijn, D., & Franzsen, D. (2024). Personalized adaptive learning in higher education: A scoping review of key characteristics and impact on academic performance and engagement. Heliyon, 10(21)._
- _Zeng, Z., Zhou, Y., & Chan, K. (2024). Exploring the impact of gamification on students' academic performance: A comprehensive meta-analysis of studies from 2008 to 2023. British Journal of Educational Technology._
- _Bringula, R. P., Balcoba, A. C., & Basa, R. S. (2016). Employable skills of information technology graduates in the Philippines. WCCCE '16, ACM._
- _Pebble (formerly TOPSPREP) Software Proposal (Parts 1–7), Team Code 2526-sem2-cs342-03, Cebu Institute of Technology – University._
- _Judge0 — Open-source online code execution system. https://judge0.com_
- _draw.io / diagrams.net — Open-source diagram editor, embed mode documentation. https://www.drawio.com_
- _Google Gemini API documentation. https://ai.google.dev_

## 2. Overall Description

### 2.1. Product perspective

Pebble is a new, standalone web system. It is made of:

- Two web apps: a Student app and an Admin app, both built with Next.js. The Student app can be installed on a phone or computer (PWA).
- One backend: a NestJS "modular monolith", meaning one program split into modules. Three parts are public: Auth (sign-in), Student, and Admin. Everything else is internal.
- One PostgreSQL database, plus Redis for short-lived data such as sign-in limits and caches.
- Outside services: Judge0 (runs code), draw.io (diagram editor), Google Gemini (AI), Google Sign-In, and Resend (sends password-reset emails).

### 2.2. User characteristics

**Student**

- BSIT/BSCS students reviewing for TOPCIT, especially those without a school review program. Basic web skills are enough.

**Admin**

- Content managers who manage questions and student accounts. They know the TOPCIT syllabus. Admin accounts are created by another admin; there is no admin sign-up.

### 2.3. Constraints

- No official past TOPCIT questions are public. Every question is written by the team from the official syllabus.
- Pebble does not copy TOPCIT syllabus text into the app, because the rights are not confirmed yet. It links to the official source instead.
- Pebble needs an internet connection. Offline use is a future requirement (Section 3.4).
- A 5-person team and a capstone timeline: the backend is one program (modular monolith), not microservices.
- No leaderboards or comparisons with other students. Progress is compared only with the student's own history and goal.
- The Mock Exam shows no feedback until it is submitted.

### 2.4. Assumptions and dependencies

- The official TOPCIT syllabus stays public, so the team can keep writing questions.
- Judge0, draw.io, Google Gemini, Google Sign-In, and Resend stay available within their usage limits during the pilot.
- The AWS EC2 server runs on free credits expected to last until about April 2027. Neon (database) and Vercel (both web apps) stay within their free or current plans.
- Pilot participants are BSIT/BSCS students recruited with school cooperation.
- Mock Exam scores and readiness levels are estimates from Pebble's own questions. They do not predict real TOPCIT results.

## 3. Specific Requirements

### 3.1. External interface requirements

#### 3.1.1. Hardware interfaces

No special hardware is needed. Users need a computer, tablet, or phone with a modern web browser. Coding and diagram tasks work best on a larger screen.

Server side: one cloud virtual machine (AWS EC2: 2 vCPU, 2 GB RAM, x86) runs the backend, Redis, and Judge0 in Docker. The database runs on a managed PostgreSQL host (Neon), and the two web apps are hosted on Vercel. This setup is sized for about 1,000 users.

#### 3.1.2. Software interfaces

- **Frontend:** Next.js (React) for both apps. The Student app is installable (PWA).
- **Backend:** Node.js with NestJS, organized as one modular program.
- **Database:** PostgreSQL, accessed through the Prisma ORM (version 7).
- **Cache:** Redis, for the sign-out list, rate limits, and short-term caches.
- **Code execution:** Self-hosted Judge0 (Docker). Supports Python, Java, C, C++, and JavaScript. Only the Execution module calls it.
- **Diagramming:** draw.io (diagrams.net), embedded in the page.
- **AI:** Google Gemini API, for explanations, rubric grading, roadmap reasons, and Mock Exam reports. Only the AI Gateway module calls it.
- **Email:** Resend, for password-reset emails.
- **Sign-in:** Passport: email and password (bcrypt) and Google OAuth 2.0. The backend issues its own JWTs.

#### 3.1.3. Communications interfaces

- The apps talk to the backend over HTTPS using JSON.
- Google Sign-In uses the OAuth 2.0 authorization-code flow. Only the backend issues Pebble sign-in tokens.
- The backend calls Gemini and Resend over HTTPS. Judge0 runs on the same server and is reached over its private Docker network.
- draw.io loads inside the student's browser. The backend does not call it.
- Notifications are in-app only. There is no push or email notification.

### 3.2. Functional requirements

Each feature below has a use case diagram, a description, and an activity diagram. Activity diagrams have two lanes: what the user does, and what Pebble does.

#### Module 1: Accounts & Sign-In

##### 1.1 Account Registration

![Use case diagram — Account Registration](srs-diagrams/UC-1.1.png)

_Figure UC-1.1: Use case diagram — Account Registration_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-1.1                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Use Case Name**  | Account Registration                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Description**    | A new student creates an account with an email and password, or with Google. Sign-up always creates a Student account. Admin accounts cannot be made this way.                                                                                                                                                                                                                                                       |
| **Preconditions**  | The student does not have an account yet.                                                                                                                                                                                                                                                                                                                                                                            |
| **Main Flow**      | 1. Student enters their first name, last name, email, and password, or picks "Continue with Google".<br>2. Pebble checks the details: a valid email that is not in use yet, and a password of at least 8 characters with an uppercase letter, a lowercase letter, and a number.<br>3. Pebble creates a Student account and signs the student in.<br>4. Student reads the Terms & Conditions, then starts onboarding. |
| **Alternate Flow** | Details are invalid or the email is taken: Pebble shows an error and the student fixes it.<br>Google: the Google email must be verified. If that email already has a password account, the student is asked to log in with their password instead.                                                                                                                                                                   |
| **Postconditions** | A new Student account exists and the student is signed in.                                                                                                                                                                                                                                                                                                                                                           |

![Activity diagram — Account Registration](srs-diagrams/AD-1.1.png)

_Figure AD-1.1: Activity diagram — Account Registration_

##### 1.2 Log In

![Use case diagram — Log In](srs-diagrams/UC-1.2.png)

_Figure UC-1.2: Use case diagram — Log In_

|                    |                                                                                                                                                                                                                                                                                                                               |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-1.2                                                                                                                                                                                                                                                                                                                        |
| **Use Case Name**  | Log In                                                                                                                                                                                                                                                                                                                        |
| **Actor(s)**       | Student, Admin                                                                                                                                                                                                                                                                                                                |
| **Description**    | A student or admin signs in. Students can use email and password or Google. Admins use email and password.                                                                                                                                                                                                                    |
| **Preconditions**  | The user already has an account.                                                                                                                                                                                                                                                                                              |
| **Main Flow**      | 1. User enters their email and password (a student may pick Google instead).<br>2. Pebble checks the credentials.<br>3. Pebble signs the user in and keeps them signed in with a secure refresh token.<br>4. Pebble opens the right home page: onboarding (if not finished) or the Student dashboard, or the Admin dashboard. |
| **Alternate Flow** | Wrong email or password: Pebble shows an error.<br>Too many tries: Pebble asks the user to wait (5 tries per 15 minutes).                                                                                                                                                                                                     |
| **Postconditions** | The user is signed in to the app that matches their role.                                                                                                                                                                                                                                                                     |

![Activity diagram — Log In](srs-diagrams/AD-1.2.png)

_Figure AD-1.2: Activity diagram — Log In_

##### 1.3 Reset Password

![Use case diagram — Reset Password](srs-diagrams/UC-1.3.png)

_Figure UC-1.3: Use case diagram — Reset Password_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :----------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-1.3                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Use Case Name**  | Reset Password                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Actor(s)**       | Student, Admin                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Description**    | A user who forgot their password gets a reset link by email.                                                                                                                                                                                                                                                                                                                                                       |
| **Preconditions**  | The user has an email-and-password account.                                                                                                                                                                                                                                                                                                                                                                        |
| **Main Flow**      | 1. User clicks "Forgot password?" and enters their email.<br>2. Pebble always shows the same message, so no one can tell which emails have accounts.<br>3. If the account exists, Pebble emails a reset link. The link works once and expires after 30 minutes.<br>4. User opens the link and enters a new password.<br>5. Pebble saves the new password and signs the user out everywhere. The user then logs in. |
| **Alternate Flow** | Link expired or already used: the user asks for a new link. A new link cancels any older one.                                                                                                                                                                                                                                                                                                                      |
| **Postconditions** | The password is changed and all old sessions are ended.                                                                                                                                                                                                                                                                                                                                                            |

![Activity diagram — Reset Password](srs-diagrams/AD-1.3.png)

_Figure AD-1.3: Activity diagram — Reset Password_

##### 1.4 Manage Profile

![Use case diagram — Manage Profile](srs-diagrams/UC-1.4.png)

_Figure UC-1.4: Use case diagram — Manage Profile_

|                    |                                                                                                                                                                                                                                                                                                                               |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-1.4                                                                                                                                                                                                                                                                                                                        |
| **Use Case Name**  | Manage Profile                                                                                                                                                                                                                                                                                                                |
| **Actor(s)**       | Student, Admin                                                                                                                                                                                                                                                                                                                |
| **Description**    | Users update their name and email, change their password, and log out.                                                                                                                                                                                                                                                        |
| **Preconditions**  | The user is signed in.                                                                                                                                                                                                                                                                                                        |
| **Main Flow**      | 1. User opens their Profile page.<br>2. User edits their name or email and saves.<br>3. To change the password, the user enters their current password and a new one.<br>4. Pebble saves the change. A password change signs out every other session.<br>5. User can log out at any time. Pebble ends the session right away. |
| **Alternate Flow** | Email already in use, or wrong current password: Pebble shows an error.                                                                                                                                                                                                                                                       |
| **Postconditions** | The profile is updated, or the user is logged out.                                                                                                                                                                                                                                                                            |

![Activity diagram — Manage Profile](srs-diagrams/AD-1.4.png)

_Figure AD-1.4: Activity diagram — Manage Profile_

#### Module 2: Onboarding & Pre-Test

##### 2.1 Onboarding & Goal Setting

![Use case diagram — Onboarding & Goal Setting](srs-diagrams/UC-2.1.png)

_Figure UC-2.1: Use case diagram — Onboarding & Goal Setting_

|                    |                                                                                                                                                                                                                                                                                                                                                                   |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-2.1                                                                                                                                                                                                                                                                                                                                                            |
| **Use Case Name**  | Onboarding & Goal Setting                                                                                                                                                                                                                                                                                                                                         |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                           |
| **Description**    | A new student sets their TOPCIT exam date and goal level, then chooses to take the pre-test or skip it.                                                                                                                                                                                                                                                           |
| **Preconditions**  | The student is signed in, has accepted the Terms, and has not finished onboarding.                                                                                                                                                                                                                                                                                |
| **Main Flow**      | 1. Student picks a target exam date, or "I haven't decided yet".<br>2. Student picks a goal level from 1 to 5.<br>3. Student chooses "Take Pre-Test" or "Skip for Now".<br>4. Pebble saves the exam date and goal level. These drive the TOPCIT countdown and the study plan's targets.<br>5. Pebble opens the pre-test, or the dashboard if the student skipped. |
| **Alternate Flow** | Skip for Now: the student can pick focus areas, then goes to the dashboard.                                                                                                                                                                                                                                                                                       |
| **Postconditions** | The exam date and goal level are saved.                                                                                                                                                                                                                                                                                                                           |

![Activity diagram — Onboarding & Goal Setting](srs-diagrams/AD-2.1.png)

_Figure AD-2.1: Activity diagram — Onboarding & Goal Setting_

##### 2.2 Pre-Test (Diagnostic Assessment)

![Use case diagram — Pre-Test (Diagnostic Assessment)](srs-diagrams/UC-2.2.png)

_Figure UC-2.2: Use case diagram — Pre-Test (Diagnostic Assessment)_

|                    |                                                                                                                                                                                                                                                                                       |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Use Case ID**    | UC-2.2                                                                                                                                                                                                                                                                                |
| **Use Case Name**  | Pre-Test (Diagnostic Assessment)                                                                                                                                                                                                                                                      |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                               |
| **Description**    | A short multiple-choice test across the four TOPCIT subjects (M1–M4). It gives Pebble a starting mastery estimate for each topic.                                                                                                                                                     |
| **Preconditions**  | The student chose "Take Pre-Test" during onboarding.                                                                                                                                                                                                                                  |
| **Main Flow**      | 1. Pebble shows the questions one at a time.<br>2. Student answers each one and moves on. No feedback is shown during the test.<br>3. Student submits.<br>4. Pebble scores the answers and saves a starting mastery estimate for each topic.<br>5. Student goes to the Study Roadmap. |
| **Alternate Flow** | None.                                                                                                                                                                                                                                                                                 |
| **Postconditions** | The starting mastery (baseline) is saved. The Study Roadmap, Knowledge Map, and Study Profile Radar use it.                                                                                                                                                                           |

![Activity diagram — Pre-Test (Diagnostic Assessment)](srs-diagrams/AD-2.2.png)

_Figure AD-2.2: Activity diagram — Pre-Test (Diagnostic Assessment)_

#### Module 3: Review Modes

##### 3.1 Study Area

![Use case diagram — Study Area](srs-diagrams/UC-3.1.png)

_Figure UC-3.1: Use case diagram — Study Area_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-3.1                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Use Case Name**  | Study Area                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Description**    | The student practices one topic from their Study Roadmap and gets instant feedback after each question.                                                                                                                                                                                                                                                                                                                            |
| **Preconditions**  | The student is signed in and the topic has published questions.                                                                                                                                                                                                                                                                                                                                                                    |
| **Main Flow**      | 1. Student picks a topic from the Study Roadmap, or starts today's mission from the dashboard.<br>2. Pebble starts a session and serves questions from that topic at a fitting difficulty.<br>3. Student answers a question.<br>4. Pebble grades it and shows the result, the correct answer, and an explanation.<br>5. Pebble updates the student's mastery estimate.<br>6. Student continues or exits. Pebble saves the session. |
| **Alternate Flow** | "Show answer" before answering counts as a miss.<br>AI grading fails: the answer is saved as "ungraded" and mastery does not change.                                                                                                                                                                                                                                                                                               |
| **Postconditions** | Mastery is updated and the session appears in Recent Sessions.                                                                                                                                                                                                                                                                                                                                                                     |

![Activity diagram — Study Area](srs-diagrams/AD-3.1.png)

_Figure AD-3.1: Activity diagram — Study Area_

##### 3.2 Zen Mode

![Use case diagram — Zen Mode](srs-diagrams/UC-3.2.png)

_Figure UC-3.2: Use case diagram — Zen Mode_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :----------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-3.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Use Case Name**  | Zen Mode                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Description**    | Endless mixed practice across the whole syllabus. Pebble picks every question for the student and adapts as they go.                                                                                                                                                                                                                                                                                                                                                                 |
| **Preconditions**  | The student is signed in.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Main Flow**      | 1. Student starts Zen Mode.<br>2. Pebble picks a subject and topic, favoring weaker areas. Strong areas still come up for review.<br>3. Pebble picks a question type and a difficulty that fits the student's mastery, and avoids questions answered in the last 7 days.<br>4. Student answers. Pebble grades it and shows feedback and an explanation.<br>5. Pebble updates mastery, so the next pick adapts.<br>6. This repeats until the student exits. Pebble saves the session. |
| **Alternate Flow** | AI grading fails: the answer is saved as "ungraded" and mastery does not change.                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Postconditions** | Mastery is updated across topics and the session is saved.                                                                                                                                                                                                                                                                                                                                                                                                                           |

![Activity diagram — Zen Mode](srs-diagrams/AD-3.2.png)

_Figure AD-3.2: Activity diagram — Zen Mode_

##### 3.3 Mock Exam

![Use case diagram — Mock Exam](srs-diagrams/UC-3.3.png)

_Figure UC-3.3: Use case diagram — Mock Exam_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-3.3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Use Case Name**  | Mock Exam                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Description**    | A timed practice exam in the official TOPCIT format: 75 questions, 150 minutes, and 1,000 points across the four subjects. One attempt per week (Monday to Sunday, Philippine time). No feedback is shown until it is submitted.                                                                                                                                                                                                                                                                                                                                                                         |
| **Preconditions**  | The student has not taken a Mock Exam this week, and the question bank has enough questions to build a paper.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Main Flow**      | 1. Student opens Mock Exam and confirms the start.<br>2. Pebble builds a paper: 21 questions from M1, 19 from M2, 18 from M3, and 17 from M4, with mixed question types and no repeats from the student's past papers.<br>3. Student answers. Pebble autosaves each answer. The student can flag questions to revisit.<br>4. Student submits, or Pebble submits automatically when time runs out.<br>5. Pebble grades everything, gives a score from 0 to 1,000 and a readiness level from 1 to 5, and writes a short AI summary.<br>6. Student views the results. Mastery and the Study Roadmap update. |
| **Alternate Flow** | Already taken this week: Mock Exam is locked until next Monday.<br>An attempt is still open: Pebble resumes it instead of starting a new one.<br>Not enough questions in the bank: the exam cannot start yet.                                                                                                                                                                                                                                                                                                                                                                                            |
| **Postconditions** | The result and report are saved. The score is an estimate from Pebble's own questions, not a prediction of the real TOPCIT result.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

![Activity diagram — Mock Exam](srs-diagrams/AD-3.3.png)

_Figure AD-3.3: Activity diagram — Mock Exam_

##### 3.4 Practical Tasks (Coding & Diagramming)

![Use case diagram — Practical Tasks (Coding & Diagramming)](srs-diagrams/UC-3.4.png)

_Figure UC-3.4: Use case diagram — Practical Tasks (Coding & Diagramming)_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-3.4                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Use Case Name**  | Practical Tasks (Coding & Diagramming)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Description**    | The student answers TOPCIT's hands-on question types in the browser: writing code or drawing diagrams. These appear in every review mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Preconditions**  | A coding or diagram question is open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Main Flow**      | 1. Student opens a coding or diagram question.<br>2. Coding: the student writes code, picks a language (Python, Java, C, C++, or JavaScript), and can run it against sample test cases. Diagram: the student draws in the built-in draw.io editor.<br>3. Student submits.<br>4. Coding: Judge0 runs the code against all test cases (40% of the points), and the AI grades the code with a rubric (60%). Diagram: Pebble turns the drawing into text, and the AI grades it against the model answer with a rubric.<br>5. Pebble shows the score and feedback (except during a Mock Exam). |
| **Alternate Flow** | Judge0 is busy for more than 10 seconds: Pebble shows a "queued" status and the student retries.<br>AI grading fails: the answer is saved as "ungraded".                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Postconditions** | The score is saved. A rubric score of 70% or higher counts as correct for mastery.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

![Activity diagram — Practical Tasks (Coding & Diagramming)](srs-diagrams/AD-3.4.png)

_Figure AD-3.4: Activity diagram — Practical Tasks (Coding & Diagramming)_

#### Module 4: Progress Tracking

##### 4.1 Student Dashboard

![Use case diagram — Student Dashboard](srs-diagrams/UC-4.1.png)

_Figure UC-4.1: Use case diagram — Student Dashboard_

|                    |                                                                                                                                                                                                                                                                                                                      |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-4.1                                                                                                                                                                                                                                                                                                               |
| **Use Case Name**  | Student Dashboard                                                                                                                                                                                                                                                                                                    |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                              |
| **Description**    | The home page. It sums up the student's own progress: goal progress, today's mission, this week's progress, the TOPCIT countdown, the study streak, and a profile for each subject.                                                                                                                                  |
| **Preconditions**  | The student is signed in.                                                                                                                                                                                                                                                                                            |
| **Main Flow**      | 1. Student opens the dashboard.<br>2. Pebble loads goal progress (latest Mock Exam score compared with the goal), today's mission (the top roadmap topic), this week's answers and accuracy, the days until the exam, the study streak, and mastery for M1–M4.<br>3. Student can start today's mission in one click. |
| **Alternate Flow** | No data yet: each card shows an empty state instead of a made-up number.                                                                                                                                                                                                                                             |
| **Postconditions** | The student sees a summary of their own progress only.                                                                                                                                                                                                                                                               |

![Activity diagram — Student Dashboard](srs-diagrams/AD-4.1.png)

_Figure AD-4.1: Activity diagram — Student Dashboard_

##### 4.2 Study Roadmap

![Use case diagram — Study Roadmap](srs-diagrams/UC-4.2.png)

_Figure UC-4.2: Use case diagram — Study Roadmap_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                               |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Use Case ID**    | UC-4.2                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Use Case Name**  | Study Roadmap                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Actor(s)**       | Student                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Description**    | A personal, ordered list of topics to study, based on current mastery and the goal level. It updates on its own after every answer.                                                                                                                                                                                                                                                                           |
| **Preconditions**  | The student is signed in. It works best after the pre-test.                                                                                                                                                                                                                                                                                                                                                   |
| **Main Flow**      | 1. Student opens the Study Roadmap (Study Plan).<br>2. Pebble ranks topics: up to 3 priority topics (furthest below the target), then developing, not started, and strong topics.<br>3. The target mastery depends on the goal level: Level 1 is 50%, rising to 90% for Level 5.<br>4. Pebble shows a short AI-written reason for each priority topic.<br>5. Student picks a topic to practice in Study Area. |
| **Alternate Flow** | If the AI reason is not ready yet, a standard message shows first.                                                                                                                                                                                                                                                                                                                                            |
| **Postconditions** | The student has an up-to-date study plan.                                                                                                                                                                                                                                                                                                                                                                     |

![Activity diagram — Study Roadmap](srs-diagrams/AD-4.2.png)

_Figure AD-4.2: Activity diagram — Study Roadmap_

##### 4.3 Knowledge Map

![Use case diagram — Knowledge Map](srs-diagrams/UC-4.3.png)

_Figure UC-4.3: Use case diagram — Knowledge Map_

|                    |                                                                                                                                                                                                                                             |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Use Case ID**    | UC-4.3                                                                                                                                                                                                                                      |
| **Use Case Name**  | Knowledge Map                                                                                                                                                                                                                               |
| **Actor(s)**       | Student                                                                                                                                                                                                                                     |
| **Description**    | A visual map of mastery for every subject, section, and topic, colored by status: priority, developing, strong, or not started.                                                                                                             |
| **Preconditions**  | The student is signed in.                                                                                                                                                                                                                   |
| **Main Flow**      | 1. Student opens the Progress page.<br>2. Pebble works out mastery at each level from the topics the student has practiced.<br>3. Pebble draws the map with a color for each status.<br>4. Student explores subjects, sections, and topics. |
| **Alternate Flow** | No practice yet: topics show as "not started".                                                                                                                                                                                              |
| **Postconditions** | The student sees where they are strong and weak, compared only with their own goal.                                                                                                                                                         |

![Activity diagram — Knowledge Map](srs-diagrams/AD-4.3.png)

_Figure AD-4.3: Activity diagram — Knowledge Map_

##### 4.4 Study Profile Radar

![Use case diagram — Study Profile Radar](srs-diagrams/UC-4.4.png)

_Figure UC-4.4: Use case diagram — Study Profile Radar_

|                    |                                                                                                                                                                                                           |
| :----------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-4.4                                                                                                                                                                                                    |
| **Use Case Name**  | Study Profile Radar                                                                                                                                                                                       |
| **Actor(s)**       | Student                                                                                                                                                                                                   |
| **Description**    | A radar chart that compares the student's current mastery in each subject with their own starting point and with last week. It never shows other students.                                                |
| **Preconditions**  | The student is signed in.                                                                                                                                                                                 |
| **Main Flow**      | 1. Student opens the Progress page.<br>2. Pebble loads current mastery per subject, the starting point (from the pre-test or first practice), and last week's values.<br>3. Pebble draws the radar chart. |
| **Alternate Flow** | Not enough history yet: only the current values show.                                                                                                                                                     |
| **Postconditions** | The student sees progress compared only with their own history.                                                                                                                                           |

![Activity diagram — Study Profile Radar](srs-diagrams/AD-4.4.png)

_Figure AD-4.4: Activity diagram — Study Profile Radar_

##### 4.5 Recent Sessions

![Use case diagram — Recent Sessions](srs-diagrams/UC-4.5.png)

_Figure UC-4.5: Use case diagram — Recent Sessions_

|                    |                                                                                                                                                                                                                      |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-4.5                                                                                                                                                                                                               |
| **Use Case Name**  | Recent Sessions                                                                                                                                                                                                      |
| **Actor(s)**       | Student                                                                                                                                                                                                              |
| **Description**    | The Practice page lists the student's last 5 completed sessions: mode, title, date, number of questions, and accuracy. Mock Exam rows show the score and link to the full result. Sessions are stored on the server. |
| **Preconditions**  | The student has completed at least one session.                                                                                                                                                                      |
| **Main Flow**      | 1. Student opens the Practice page.<br>2. Pebble loads the last 5 completed sessions.<br>3. Student opens a Mock Exam row to see its full result.                                                                    |
| **Alternate Flow** | No completed sessions yet: the list is empty.                                                                                                                                                                        |
| **Postconditions** | The student can review recent practice.                                                                                                                                                                              |

![Activity diagram — Recent Sessions](srs-diagrams/AD-4.5.png)

_Figure AD-4.5: Activity diagram — Recent Sessions_

#### Module 5: Admin

##### 5.1 Content Bank

![Use case diagram — Content Bank](srs-diagrams/UC-5.1.png)

_Figure UC-5.1: Use case diagram — Content Bank_

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-5.1                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Use Case Name**  | Content Bank                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Actor(s)**       | Admin                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Description**    | Admins view, filter, and add practice questions of every type: multiple-choice, short answer, description, and performance tasks (case analysis, diagram, and coding).                                                                                                                                                                                                                                                                                                           |
| **Preconditions**  | The admin is signed in.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Main Flow**      | 1. Admin opens the Content Bank.<br>2. Pebble lists the questions. The admin can filter by topic, type, difficulty, and status.<br>3. Admin clicks "Add Question" and fills in the form: topic, type, difficulty, the question, and its answer key or rubric (plus test cases for coding and a reference diagram for diagrams).<br>4. Admin sets the status: Published, Draft, or Under Review.<br>5. Pebble checks and saves it. Published questions reach students right away. |
| **Alternate Flow** | Missing or invalid fields: Pebble shows an error.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Postconditions** | The question is saved. Only published questions are shown to students.                                                                                                                                                                                                                                                                                                                                                                                                           |

![Activity diagram — Content Bank](srs-diagrams/AD-5.1.png)

_Figure AD-5.1: Activity diagram — Content Bank_

##### 5.2 User Management

![Use case diagram — User Management](srs-diagrams/UC-5.2.png)

_Figure UC-5.2: Use case diagram — User Management_

|                    |                                                                                                                                                                                                                                                                                                                                                               |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Use Case ID**    | UC-5.2                                                                                                                                                                                                                                                                                                                                                        |
| **Use Case Name**  | User Management                                                                                                                                                                                                                                                                                                                                               |
| **Actor(s)**       | Admin                                                                                                                                                                                                                                                                                                                                                         |
| **Description**    | Admins view student accounts, add users, open a student's profile, and sign a user out of all devices.                                                                                                                                                                                                                                                        |
| **Preconditions**  | The admin is signed in.                                                                                                                                                                                                                                                                                                                                       |
| **Main Flow**      | 1. Admin opens User Management.<br>2. Pebble lists student accounts. The admin can search by email.<br>3. Admin can add a user (Student or Admin) with a starting password.<br>4. Admin can open a student's profile: scores, mastery per subject, Mock Exam history, roadmap progress, and weekly activity.<br>5. Admin can sign a user out of all sessions. |
| **Alternate Flow** | Email already in use when adding a user: Pebble shows an error.                                                                                                                                                                                                                                                                                               |
| **Postconditions** | Account changes are saved.                                                                                                                                                                                                                                                                                                                                    |

![Activity diagram — User Management](srs-diagrams/AD-5.2.png)

_Figure AD-5.2: Activity diagram — User Management_

##### 5.3 Admin Dashboard

![Use case diagram — Admin Dashboard](srs-diagrams/UC-5.3.png)

_Figure UC-5.3: Use case diagram — Admin Dashboard_

|                    |                                                                                                                                                                                                                                             |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Use Case ID**    | UC-5.3                                                                                                                                                                                                                                      |
| **Use Case Name**  | Admin Dashboard                                                                                                                                                                                                                             |
| **Actor(s)**       | Admin                                                                                                                                                                                                                                       |
| **Description**    | Shows platform totals only, never a single student's name: total students, total questions, questions awaiting review, active students this week, user growth, weekly sessions, questions per topic, recent activity, and Mock Exam totals. |
| **Preconditions**  | The admin is signed in.                                                                                                                                                                                                                     |
| **Main Flow**      | 1. Admin opens the dashboard.<br>2. Pebble computes the platform totals.<br>3. Pebble shows them as cards and charts.                                                                                                                       |
| **Alternate Flow** | No data yet: each card shows an empty state instead of a made-up number.                                                                                                                                                                    |
| **Postconditions** | The admin sees how the platform is being used.                                                                                                                                                                                              |

![Activity diagram — Admin Dashboard](srs-diagrams/AD-5.3.png)

_Figure AD-5.3: Activity diagram — Admin Dashboard_

#### Module 6: Notifications

##### 6.1 Notifications

![Use case diagram — Notifications](srs-diagrams/UC-6.1.png)

_Figure UC-6.1: Use case diagram — Notifications_

|                    |                                                                                                                                                                                                                                                                                                                                           |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use Case ID**    | UC-6.1                                                                                                                                                                                                                                                                                                                                    |
| **Use Case Name**  | Notifications                                                                                                                                                                                                                                                                                                                             |
| **Actor(s)**       | Student, Admin                                                                                                                                                                                                                                                                                                                            |
| **Description**    | A bell in the header shows in-app notifications (no email or push). Students get reminders and updates about their own study. Admins get daily summaries of platform events.                                                                                                                                                              |
| **Preconditions**  | The user is signed in.                                                                                                                                                                                                                                                                                                                    |
| **Main Flow**      | 1. The app checks for notifications every minute.<br>2. Pebble refreshes the user's notifications from current data, at most once a minute.<br>3. New ones pop up and are added to the bell list (newest 30).<br>4. User opens a notification to go to the related page. It is marked as read. The user can also mark all as read.        |
| **Alternate Flow** | Student examples: welcome, pre-test and study reminders, Mock Exam open and result, exam countdown, topic goal reached, weekly summary, new questions.<br>Admin examples: questions added, new students, Mock Exams submitted (scores only, no names), questions awaiting review, AI grading failures, and a low Mock Exam question pool. |
| **Postconditions** | The user sees up-to-date notifications.                                                                                                                                                                                                                                                                                                   |

![Activity diagram — Notifications](srs-diagrams/AD-6.1.png)

_Figure AD-6.1: Activity diagram — Notifications_

### 3.3. Non-functional requirements

#### Performance

- Mastery updates right away, in the same request as the answer.
- Normal requests (submitting an answer, loading the roadmap or a dashboard) respond within 500 ms for 95% of requests under load. AI and code-running calls are excluded.
- Supports at least 150 students using Pebble at the same time (about 10–15% of 1,000 users).
- Handles 50–100 students taking a Mock Exam at the same time.
- Supports at least 1,000 accounts and 600 questions on the current single-server setup.
- AI explanations are saved per question after the first time, so later views are instant.
- AI work that is not needed right away, such as roadmap reasons, runs in the background so pages do not wait.
- Code runs are queued, not rejected. If the wait passes 10 seconds, the student sees a "queued" status.
- Database connections are pooled (20–50 to start) so busy periods do not cause delays.

#### Usability

- A System Usability Scale (SUS) score of at least 70, aiming for 80, in user testing.
- Works on phones, tablets, and computers.
- Empty or missing data shows a clear empty state, never a made-up number.

#### Security

- Role-based access: every Student and Admin page checks a signed token on the server. Pebble never trusts a role sent by the browser.
- Passwords are hashed with bcrypt and never returned. They need at least 8 characters with an uppercase letter, a lowercase letter, and a number.
- Sign-up always creates Student accounts. Only an admin can create another admin.
- Sign-in protection: limits per IP address and per account (for example, 5 log-in tries per 15 minutes). The access token lasts 1 hour. The refresh token lasts 7 days, lives in a secure HttpOnly cookie, and is replaced on every use. Logging out or changing a password ends sessions right away.
- Only the Student and Admin apps may call the API (locked CORS).
- AI calls and code runs have per-account limits to prevent abuse.
- Privacy: admins can view one student's study data (answers, mastery, pre-test and Mock Exam results, roadmap progress, and activity) for overview only. Students agree to this in the Terms & Conditions at sign-up. It is never shown to other students, and passwords are never shown. Platform reports show totals only.
- All traffic uses HTTPS.
- The backend keeps no sign-in state in memory. It lives in the token and Redis, so any server copy can handle any request.

#### Reliability

- The backend, database, and Judge0 target 99% uptime during the pilot.
- Judge0 and draw.io are monitored, especially during Mock Exam weeks, because downtime during an exam hurts the attempt.
- Mock Exam answers are autosaved and an open attempt can be resumed. The deadline is enforced on the server (with a 60-second grace period), and an expired attempt is submitted automatically.
- If AI grading fails, the answer is marked "ungraded". Pebble never guesses a score.
- Progress and session history are stored on the server, so they survive browser restarts and device changes.
- Because the backend keeps no sign-in state in memory, more server copies can be added behind a load balancer later.

### 3.4. Future requirements

These are planned but not built yet:

- Offline mode: a service worker that caches questions so students can keep practicing multiple-choice and short-answer questions offline, then syncs when back online. The server record stays the source of truth.
- AI question drafting with a review queue: admins ask the AI to draft questions for a syllabus topic. Drafts wait in a review queue until another admin approves them. AI drafts are never published automatically.
- Suspending accounts: admins can suspend or reactivate a student account.
- Analytics page: a separate admin page with detailed usage and pilot-study reports. Today, platform totals are shown on the Admin dashboard.
- Admin two-factor sign-in: admins confirm their sign-in with a second step, such as a code.

### 3.5. Requirement changes from MVP validation

Fourteen BSIT/BSCS students used the live MVP from November 14 to 18, 2026 (mean SUS score 78.9). The full results are in `docs/final-submission/MVP_Validation_Findings_and_Refactoring_Priorities.md`. This table links each finding to the requirement change it drives. Requirements below are **proposed** until the team approves them; build progress is tracked in `docs/final-submission/Refactoring_Evidence.docx`.

| #   | Validation Finding                                                                        | Evidence                                                                                  | SMART Objective / Outcome Affected                              | Proposed Refactoring                                                            | Expected Improvement                                     | Priority |
| --- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- | -------- |
| 1   | AI feedback is intermittently unavailable and its usage meter does not track Zen Mode use | R4 (three answers), R5 (meter stayed 30/30 after Zen Mode answers)                        | Specific Objective 16; reliability                              | Single AI Gateway for metering, status and non-AI fallback                      | Reliability; user satisfaction                           | Low      |
| 2   | Students cannot tell what a valid answer looks like for constructed-response items        | R1, R5, R11 (3 of 14)                                                                     | Specific Objectives 2, 11, 16; accuracy, usability              | Required answer contract per item; specific, visible validation messages        | Accuracy; usability                                      | Medium   |
| 3   | Coding and diagramming practice is the least validated part                               | Coding mean 3.82, diagramming 3.88; 6 of 14 never tried diagramming; R3, R5, R7, R11, R12 | Specific Objectives 9, 10, 16; effectiveness, user satisfaction | Tool interaction parity, guaranteed exposure in Zen Mode, diagram content check | Realism ratings and reach of practical tasks             | Low      |
| 4   | Students value benchmark comparison that the requirements exclude                         | 13 of 14 agree (mean 4.36); R3                                                            | Specific Objectives 5, 13; user satisfaction                    | Opt-in Benchmark beside the self-referential Radar; update requirements         | Requirements consistency; testable self-efficacy results | Low      |

**Proposed requirement changes**

- **AI availability and usage (Finding 1, Reliability).** Every AI call goes through the AI Gateway and is counted in one usage record. The student always sees the AI's status: available, limit reached (with the reset time), or temporarily unavailable. When the AI cannot answer, the student still gets the answer key, rubric and reference link, with a note saying why the AI explanation is missing.
- **Answer instructions for written answers (Finding 2, Module 3).** Every short-answer, calculation and diagram-text question states the expected answer form, the minimum and maximum length, whether working must be shown, and a one-line scoring summary. These are required fields when an admin authors the question. A rejected answer shows a message beside the input that names the exact limit, and long text wraps inside diagram text boxes.
- **Practical-task tools (Finding 3, Module 3.4).** The diagram and Draw tools support double-click to edit labels, undo and redo, a whole-stroke eraser, and keep each question's drawing when the student moves away and back. Each Zen Mode session includes a minimum share of coding and diagramming questions, within its adaptive logic. Every diagram question is checked against its reference diagram before publication.
- **Benchmark comparison (Finding 4, Module 4).** The Study Profile Radar stays self-referential and on by default. The Benchmark view is opt-in and shows group totals only: no names, rankings, leaderboards or live counts of other students. Opt-in and views are logged so the pilot can compare self-efficacy results between students who use it and those who do not. Specific Objective 5 is reworded to match once the team confirms this decision.
