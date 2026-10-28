**CEBU INSTITUTE OF TECHNOLOGY**

_**UNIVERSITY**_

_COLLEGE OF COMPUTER STUDIES_

**Software Test Document**

_for_

**Pebble**

An AI-Adaptive Web App Reviewer for TOPCIT Certification Preparation  
_**Change History**_

| Date     | Version | Description                                                                                                                                                                   | Author           |
| :------- | :------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------- |
| 10/17/26 | 1.0     | Initial STD draft. Black-box test design for all SRS functional modules (UC-1.1 to UC-5.4) and selected non-functional requirements, derived from SRS v1.0 (August 21, 2026). | Development Team |
|          |         |                                                                                                                                                                               |                  |
|          |         |                                                                                                                                                                               |                  |

_**Table of Contents**_

**Change History** 2

**Table of Contents** 3

**1\. Introduction** 6

1.1 System Overview 6

1.2 Test Approach 6

1.3 Definitions and Acronyms 7

**2\. Test Plan** 8

2.1 Features to be Tested 8

2.2 Features not to be Tested 9

2.3 Testing Tools and Environment 9

**3\. Test Cases** 10

3.1 Case-1 (REG-01) 10

3.2 Case-2 (REG-02) 11

3.3 Case-3 (REG-03) 11

3.4 Case-4 (REG-04) 11

3.5 Case-5 (REG-05) 12

3.6 Case-6 (REG-06) 12

3.7 Case-7 (REG-07) 13

3.8 Case-8 (REG-08) 13

3.9 Case-9 (REG-09) 13

3.10 Case-10 (REG-10) 14

3.11 Case-11 (REG-11) 14

3.12 Case-12 (REG-12) 15

3.13 Case-13 (REG-13) 15

3.14 Case-14 (REG-14) 16

3.15 Case-15 (REG-15) 16

3.16 Case-16 (REG-16) 16

3.17 Case-17 (LOG-01) 17

3.18 Case-18 (LOG-02) 17

3.19 Case-19 (LOG-03) 18

3.20 Case-20 (LOG-04) 18

3.21 Case-21 (LOG-05) 18

3.22 Case-22 (LOG-06) 19

3.23 Case-23 (LOG-07) 19

3.24 Case-24 (LOG-08) 20

3.25 Case-25 (LOG-09) 20

3.26 Case-26 (LOG-10) 20

3.27 Case-27 (DGN-01) 21

3.28 Case-28 (DGN-02) 21

3.29 Case-29 (DGN-03) 22

3.30 Case-30 (DGN-04) 22

3.31 Case-31 (DGN-05) 23

3.32 Case-32 (DGN-06) 23

3.33 Case-33 (DGN-07) 23

3.34 Case-34 (DGN-08) 24

3.35 Case-35 (SAR-01) 24

3.36 Case-36 (SAR-02) 25

3.37 Case-37 (SAR-03) 25

3.38 Case-38 (SAR-04) 25

3.39 Case-39 (SAR-05) 26

3.40 Case-40 (SAR-06) 26

3.41 Case-41 (SAR-07) 27

3.42 Case-42 (SAR-08) 27

3.43 Case-43 (SAR-09) 28

3.44 Case-44 (ZEN-01) 28

3.45 Case-45 (ZEN-02) 28

3.46 Case-46 (ZEN-03) 29

3.47 Case-47 (ZEN-04) 29

3.48 Case-48 (ZEN-05) 30

3.49 Case-49 (ZEN-06) 30

3.50 Case-50 (MCK-01) 30

3.51 Case-51 (MCK-02) 31

3.52 Case-52 (MCK-03) 31

3.53 Case-53 (MCK-04) 32

3.54 Case-54 (MCK-05) 32

3.55 Case-55 (MCK-06) 33

3.56 Case-56 (MCK-07) 33

3.57 Case-57 (MCK-08) 33

3.58 Case-58 (MCK-09) 34

3.59 Case-59 (MCK-10) 34

3.60 Case-60 (PRC-01) 35

3.61 Case-61 (PRC-02) 35

3.62 Case-62 (PRC-03) 35

3.63 Case-63 (PRC-04) 36

3.64 Case-64 (PRC-05) 36

3.65 Case-65 (PRC-06) 37

3.66 Case-66 (PRC-07) 37

3.67 Case-67 (PRC-08) 37

3.68 Case-68 (PRC-09) 38

3.69 Case-69 (PRC-10) 38

3.70 Case-70 (PRC-11) 39

3.71 Case-71 (RDM-01) 39

3.72 Case-72 (RDM-02) 39

3.73 Case-73 (RDM-03) 40

3.74 Case-74 (RDM-04) 40

3.75 Case-75 (KMP-01) 41

3.76 Case-76 (KMP-02) 41

3.77 Case-77 (KMP-03) 42

3.78 Case-78 (KMP-04) 42

3.79 Case-79 (RAD-01) 42

3.80 Case-80 (RAD-02) 43

3.81 Case-81 (RAD-03) 43

3.82 Case-82 (RAD-04) 44

3.83 Case-83 (SHL-01) 44

3.84 Case-84 (SHL-02) 44

3.85 Case-85 (SHL-03) 45

3.86 Case-86 (SHL-04) 45

3.87 Case-87 (SHL-05) 46

3.88 Case-88 (SHL-06) 46

3.89 Case-89 (SHL-07) 46

3.90 Case-90 (CBK-01) 47

3.91 Case-91 (CBK-02) 47

3.92 Case-92 (CBK-03) 48

3.93 Case-93 (CBK-04) 48

3.94 Case-94 (CBK-05) 48

3.95 Case-95 (CBK-06) 49

3.96 Case-96 (CBK-07) 49

3.97 Case-97 (CBK-08) 50

3.98 Case-98 (CBK-09) 50

3.99 Case-99 (CBK-10) 50

3.100 Case-100 (CBK-11) 51

3.101 Case-101 (CBK-12) 51

3.102 Case-102 (CBK-13) 52

3.103 Case-103 (ACC-01) 52

3.104 Case-104 (ACC-02) 52

3.105 Case-105 (ACC-03) 53

3.106 Case-106 (ACC-04) 53

3.107 Case-107 (ACC-05) 54

3.108 Case-108 (ACC-06) 54

3.109 Case-109 (ACC-07) 54

3.110 Case-110 (ACC-08) 55

3.111 Case-111 (ACC-09) 55

3.112 Case-112 (ACC-10) 56

3.113 Case-113 (ANL-01) 56

3.114 Case-114 (ANL-02) 56

3.115 Case-115 (ANL-03) 57

3.116 Case-116 (ANL-04) 57

3.117 Case-117 (ANL-05) 58

3.118 Case-118 (ANL-06) 58

3.119 Case-119 (NFR-01) 58

3.120 Case-120 (NFR-02) 59

3.121 Case-121 (NFR-03) 59

3.122 Case-122 (NFR-04) 60

**Appendix (Test Logs)** 61

A.1 Log for Test n 61

A.2 Test Results 64

A.3 Incident Report 65

# _**1\. Introduction**_

## _**1.1 System Overview**_

Pebble (developed under the working name TOPSPREP) is an AI-adaptive web application that helps Filipino BSIT/BSCS students prepare for the TOPCIT certification exam. It has two client surfaces, a Student PWA and an Admin web panel (both Next.js). Both use one NestJS modular-monolith backend over HTTPS/REST and a PostgreSQL database, with Redis for JWT revocation and rate limiting. A self-hosted Judge0 instance runs coding items, an embedded draw.io editor handles diagramming items, and an external AI API produces explanations and Mock Exam reports.

This document designs tests for the five functional modules in the Software Requirements Specifications (SRS):

- **Module 1 — Authentication & Account Access (UC-1.1, UC-1.2).** Registration by email/password or Google OAuth (always role \= student) and login for Students and Admins with a server-issued JWT.

- **Module 2 — Assessment & Onboarding (UC-2.1).** A 15–25 item multiple-choice diagnostic that sets the per-domain mastery baseline.

- **Module 3 — Review Modes (UC-3.1 to UC-3.4).** Study Area, Zen Mode, timed Mock Exam with an AI performance report, and Practical Task Practice for coding and diagramming.

- **Module 4 — Progress Tracking (UC-4.1 to UC-4.4).** AI-guided Study Roadmap, Knowledge Map, Study Profile Radar and Session History Log.

- **Module 5 — Admin (UC-5.1, UC-5.3, UC-5.4).** Content Bank CRUD, Student Account Management, and Analytics & Reporting.

## _**1.2 Test Approach**_

The test cases are designed from the SRS use cases: each main flow, precondition and postcondition becomes at least one case. The following techniques were used, and every case names the ones it applies:

- **Equivalence Partitioning (EP):** inputs are split into valid and invalid classes and one representative is tested per class.

- **Boundary Value Analysis (BVA):** ranges are tested at and next to their limits (for example, password length 7, 8, 72, 73; diagnostic size 15–25; Mock Exam burst 50–100).

- **Use-case flow testing (UC):** main flows, decisions such as "Valid?", "Type?" and "Time elapsed?", and unmet preconditions.

- **Error guessing (EG):** privilege escalation, token tampering, dependency failures (AI API, Judge0, draw.io) and offline use.

- **Load testing (LD):** the concurrency and response-time targets in SRS 3.4, using k6.

This is a design-only document. Cases state inputs, expected outputs and procedures, but they have not been executed; the Appendix holds the logs, results table and incident report form to fill in during execution.

Statement/branch coverage analysis needs source code, so it is not part of this black-box design. Where the SRS does not state a value or rule, the case says so in an **Assumption** line, and these should be confirmed with the team before the document is baselined.

## _**1.3 Definitions and Acronyms**_

| Term         | Definition                                                                                                 |
| :----------- | :--------------------------------------------------------------------------------------------------------- |
| TOPCIT       | Test of Practical Competency in ICT, the target certification exam.                                        |
| SRS / STD    | Software Requirements Specifications / Software Test Document (this document).                             |
| UC           | Use case, identified as UC-module.number in the SRS (for example, UC-1.1).                                 |
| EP           | Equivalence Partitioning: dividing an input's domain into classes the system should treat alike.           |
| BVA          | Boundary Value Analysis: testing at and around the edges of a valid range.                                 |
| EG / LD      | Error guessing / Load testing.                                                                             |
| MCQ          | Multiple-Choice Question.                                                                                  |
| PWA          | Progressive Web App, installable and partly usable offline through a service worker.                       |
| JWT          | JSON Web Token, the signed session token issued by the backend.                                            |
| RBAC         | Role-Based Access Control: Student and Admin routes restricted by a server-verified role.                  |
| BKT          | Bayesian Knowledge Tracing, the model behind the mastery estimate.                                         |
| Mastery band | A range of mastery values shown with one color on the Knowledge Map (low, mid, high).                      |
| Judge0       | Self-hosted code execution service used for coding items.                                                  |
| draw.io      | Embedded diagram editor used for diagramming items.                                                        |
| p95          | 95th percentile response time.                                                                             |
| Fixture      | A named starting state of data and services (F1 to F9, listed in Section 3\) that a test case begins from. |
| Pass / Fail  | A case passes only if every item in its expected output is observed; otherwise it fails.                   |

# _**2\. Test Plan**_

## _**2.1 Features to be Tested**_

**Module 1 — Authentication & Account Access**

- Registration with email/password: email format, presence and duplicates (any letter case); password presence, length and complexity.

- Registration with Google OAuth: verified, unverified, missing email, and email already in use.

- Role assignment: every registered account is a Student, even if the request asks for Admin.

- Login for Student and Admin, failed login messages, Google login limited to provisioned Students, and JWT role checks on protected routes.

**Module 2 — Assessment & Onboarding**

- Diagnostic size (15–25 MCQ items), completeness check, per-domain baseline, seeding of the Knowledge Map and Roadmap, and access rules.

**Module 3 — Review Modes**

- Study Area: topic-scoped items, feedback, cached AI explanations, mastery update, session logging, offline MCQ review.

- Zen Mode: mixed endless stream, weak-domain weighting, adaptive difficulty, immediate mastery update.

- Mock Exam: timed attempt, no feedback during the exam, AI performance report, Roadmap re-ranking, failure handling, and the 50–100 attempt burst.

- Practical Task Practice: Monaco/Judge0 grading, error and timeout results, queueing, draw.io canvas, self-assessment, offline and outage behavior.

**Module 4 — Progress Tracking**

- Study Roadmap order and re-ranking; Knowledge Map colors and updates; Study Profile Radar (own history only); Session History in local storage and its persistence.

**Module 5 — Admin**

- Content Bank create, edit, delete and filter for MCQ, coding and diagramming items; student account search, filter and status change; aggregate analytics without individual data.

**Cross-cutting**

- 150 concurrent sessions at p95 ≤ 500 ms, HTTPS only, stateless backend, and non-blocking AI calls.

**Traceability of SRS use cases to test cases**

| SRS item | Name                                   | Test case IDs    | Cases |
| :------- | :------------------------------------- | :--------------- | :---- |
| UC-1.1   | Account Registration                   | REG-01 to REG-16 | 16    |
| UC-1.2   | Login                                  | LOG-01 to LOG-10 | 10    |
| UC-2.1   | Diagnostic Placement Assessment        | DGN-01 to DGN-08 | 8     |
| UC-3.1   | Study Area                             | SAR-01 to SAR-09 | 9     |
| UC-3.2   | Zen Mode                               | ZEN-01 to ZEN-06 | 6     |
| UC-3.3   | Mock Exam                              | MCK-01 to MCK-10 | 10    |
| UC-3.4   | Practical Task Practice                | PRC-01 to PRC-11 | 11    |
| UC-4.1   | AI-Guided Study Roadmap                | RDM-01 to RDM-04 | 4     |
| UC-4.2   | Knowledge Map                          | KMP-01 to KMP-04 | 4     |
| UC-4.3   | Study Profile Radar                    | RAD-01 to RAD-04 | 4     |
| UC-4.4   | Session History Log                    | SHL-01 to SHL-07 | 7     |
| UC-5.1   | Content Bank CRUD                      | CBK-01 to CBK-13 | 13    |
| UC-5.3   | Student Account Management             | ACC-01 to ACC-10 | 10    |
| UC-5.4   | Analytics & Reporting                  | ANL-01 to ANL-06 | 6     |
| SRS 3.4  | Non-functional requirements (selected) | NFR-01 to NFR-04 | 4     |
|          | Total                                  |                  | 122   |

## _**2.2 Features not to be Tested**_

- AI-assisted item drafting and review. SRS 1.2 lists it in scope, but SRS 3.2 has no use case for it, so there is nothing to test against yet.

- Quality and correctness of AI-written content, and the statistical validity of the BKT model. Only observable behavior is tested (for example, mastery rises after a correct answer).

- Exam goal and countdown, study streak, and practice-session internals. They are not in this SRS; function-level tests for them are in the separate function-level STD (Refactored STD).

- Function-level (white-box) tests for registration, content bank browsing and account listing, which the separate function-level STD (Refactored STD) already covers with code coverage plans.

- Internals of third-party services: Judge0 sandbox security, the draw.io editor, the Google consent screen, bcrypt, JWT libraries, Redis and PostgreSQL. Only their observable effects are checked.

- Wireframes and visual design. The wireframe sections of the SRS are empty, and look and feel is judged in usability testing (SUS ≥ 70, target 80), not here.

- Long-running non-functional targets: 99% uptime monitoring during the pilot and infrastructure sizing for 1,000 accounts. Only the load cases NFR-01, MCK-09, MCK-10, PRC-06 and CBK-13 are designed here.

- Test execution results. This version is design-only; Appendix A holds blank logs.

## _**2.3 Testing Tools and Environment**_

| Item                            | Value                                                                                                                                                                                                                       |
| :------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clients under test              | Student PWA and Admin panel (Next.js) in the latest desktop Chrome and on Android Chrome.                                                                                                                                   |
| Backend under test              | NestJS REST API over HTTPS, PostgreSQL (seeded by fixtures), Redis.                                                                                                                                                         |
| Third-party services            | Self-hosted Judge0 (Docker) and embedded draw.io are real in F3, F7 and F8. Google OAuth profile and AI API are stubbed by a mock server, so responses and failures are repeatable; a short smoke run uses the real AI API. |
| API tests (proposed)            | Vitest with Supertest for requests, status codes and database checks.                                                                                                                                                       |
| UI and offline tests (proposed) | Playwright, including offline mode and multi-user sessions; browser DevTools for local storage and network payloads.                                                                                                        |
| Load tests (proposed)           | k6 scripts for the 50, 100 and 150-user scenarios; p95 values from the k6 summary.                                                                                                                                          |
| Test environment                | A staging host sized like the pilot deployment and served over HTTPS, reset to the named fixture before each case.                                                                                                          |
| Tools to be confirmed           | The tool names above are proposals and should be matched to the team's repository before execution.                                                                                                                         |

# _**3\. Test Cases**_

Each case follows the template: Purpose, Inputs, Expected Outputs & Pass/Fail Criteria, and Test Procedure. A case begins from the fixture named in its first procedure step. Passwords used in examples are test values.

**Fixtures**

| ID  | Name                         | State                                                                                                                                                                                                                      |
| :-- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Clean environment            | Empty users table; Student app, Admin panel and API running; Google OAuth, AI API stubbed.                                                                                                                                 |
| F2  | Student, onboarding not done | Student juan.delacruz@cit.edu / Review2026A, role student, status active; no diagnostic taken.                                                                                                                             |
| F3  | Student after diagnostic     | As F2 with a completed diagnostic (known answer key), Roadmap generated, a weakest Domain W and a strongest Domain S; no practice sessions; content bank of at least 60 items across 4 or more domains and all item types. |
| F4  | Student with history         | As F3 plus 2 completed practice sessions (1 Study Area, 1 Zen) on different days.                                                                                                                                          |
| F5  | Admin and small content bank | Admin admin@cit.edu / Admin2026A, role admin; content bank of 12 items: 6 MCQ, 3 coding with test cases, 3 diagramming with reference diagrams, over 3 domains.                                                            |
| F6  | Account list                 | Students ana.reyes, ben.lim, carla.go (Active); dan.uy, ella.tan (Suspended), all @cit.edu; plus admin@cit.edu.                                                                                                            |
| F7  | Mock Exam environment        | As F3; Judge0 and draw.io reachable; Mock Exam item set with MCQ, coding and diagramming items; duration configurable.                                                                                                     |
| F8  | Load environment             | Staging host sized for the pilot; 1,000 seeded students; 600-item content bank; k6 scripts ready.                                                                                                                          |
| F9  | Analytics data               | 10 students with at least 3 sessions each across all modes; 3 students with recorded pilot consent; a calculation sheet of expected totals.                                                                                |

**Module 1 — Authentication & Account Access (UC-1.1, UC-1.2)**

## _**3.1 Case-1 (REG-01)**_

### _**3.1.1 Purpose**_

Valid email/password registration creates a Student account and a session.

_Technique(s): EP (valid class), BVA (nominal)_

### _**3.1.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review2026A (11 characters)

### _**3.1.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Account created with role \= student; stored password\_hash is a bcrypt hash (starts with "\$2") and is not equal to the entered password; google\_id is empty; a signed JWT with role claim \= student is issued; the student is taken to the diagnostic onboarding.

Pass if all expected items are observed; otherwise Fail.

### _**3.1.4 Test Procedure**_

1. Set up Fixture F1.

2. Open the Register page of the Student app.

3. Enter the inputs in 3.1.2 and submit.

4. Inspect the response and the users table; decode the JWT payload.

5. Compare what was observed with 3.1.3.

## _**3.2 Case-2 (REG-02)**_

### _**3.2.1 Purpose**_

Reject registration with an email that is already registered.

_Technique(s): EP (invalid: duplicate email)_

### _**3.2.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review2026A

### _**3.2.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Registration is rejected with an "account already exists" error (HTTP 409 or equivalent); no second user record is created; no JWT is issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.2.4 Test Procedure**_

1. Set up Fixture F2.

2. Submit the Register form with the inputs in 3.2.2.

3. Count rows in the users table for that email.

4. Compare what was observed with 3.2.3.

## _**3.3 Case-3 (REG-03)**_

### _**3.3.1 Purpose**_

Reject a duplicate email that differs only in letter case.

_Technique(s): EP (invalid: duplicate email), EG_

**Assumption:** The SRS does not state that emails are case-insensitive; assumed, as in the implemented Auth module.

### _**3.3.2 Inputs**_

email \= JUAN.DelaCruz@CIT.edu; password \= Review2026A

### _**3.3.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Rejected as a duplicate; no new user record; no JWT issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.3.4 Test Procedure**_

1. Set up Fixture F2.

2. Submit the Register form with the inputs in 3.3.2.

3. Count rows in the users table ignoring case.

4. Compare what was observed with 3.3.3.

## _**3.4 Case-4 (REG-04)**_

### _**3.4.1 Purpose**_

Reject a malformed email address.

_Technique(s): EP (invalid: malformed email)_

### _**3.4.2 Inputs**_

email \= juan.delacruz.cit.edu (no "@"); password \= Review2026A

### _**3.4.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Validation error is shown on the email field; no user record is created; no JWT is issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.4.4 Test Procedure**_

1. Set up Fixture F1.

2. Submit the Register form with the inputs in 3.4.2.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.4.3.

## _**3.5 Case-5 (REG-05)**_

### _**3.5.1 Purpose**_

Reject an empty email.

_Technique(s): EP (invalid: empty)_

### _**3.5.2 Inputs**_

email \= (empty); password \= Review2026A

### _**3.5.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Validation error (email required); no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.5.4 Test Procedure**_

1. Set up Fixture F1.

2. Leave the email blank, enter the password and submit.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.5.3.

## _**3.6 Case-6 (REG-06)**_

### _**3.6.1 Purpose**_

Reject an empty password.

_Technique(s): EP (invalid: empty)_

### _**3.6.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= (empty)

### _**3.6.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Validation error (password required); no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.6.4 Test Procedure**_

1. Set up Fixture F1.

2. Enter the email, leave the password blank and submit.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.6.3.

## _**3.7 Case-7 (REG-07)**_

### _**3.7.1 Purpose**_

Reject a password one character below the minimum length.

_Technique(s): BVA (min−1)_

**Assumption:** Password policy (8–72 characters; at least one uppercase letter, one lowercase letter and one digit) is not in the SRS; carried over from the implemented Auth module. Confirm before baselining.

### _**3.7.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review1 (7 characters)

### _**3.7.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Rejected: password must be at least 8 characters; no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.7.4 Test Procedure**_

1. Set up Fixture F1.

2. Submit the Register form with the inputs in 3.7.2.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.7.3.

## _**3.8 Case-8 (REG-08)**_

### _**3.8.1 Purpose**_

Accept a password at the minimum length.

_Technique(s): BVA (min)_

**Assumption:** Password policy as in REG-07.

### _**3.8.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review12 (8 characters)

### _**3.8.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Account created with role \= student; JWT issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.8.4 Test Procedure**_

1. Set up Fixture F1.

2. Submit the Register form with the inputs in 3.8.2.

3. Check the users table and the response.

4. Compare what was observed with 3.8.3.

## _**3.9 Case-9 (REG-09)**_

### _**3.9.1 Purpose**_

Accept a password at the maximum length.

_Technique(s): BVA (max)_

**Assumption:** Password policy as in REG-07.

### _**3.9.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= "Aa1" followed by 69 × "x" (72 characters)

### _**3.9.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Account created with role \= student; JWT issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.9.4 Test Procedure**_

1. Set up Fixture F1.

2. Build the 72-character password and submit the Register form.

3. Check the users table and the response.

4. Compare what was observed with 3.9.3.

## _**3.10 Case-10 (REG-10)**_

### _**3.10.1 Purpose**_

Reject a password one character above the maximum length.

_Technique(s): BVA (max+1)_

**Assumption:** Password policy as in REG-07.

### _**3.10.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= "Aa1" followed by 70 × "x" (73 characters)

### _**3.10.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Rejected: password must be at most 72 characters; no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.10.4 Test Procedure**_

1. Set up Fixture F1.

2. Build the 73-character password and submit the Register form.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.10.3.

## _**3.11 Case-11 (REG-11)**_

### _**3.11.1 Purpose**_

Reject a password with no digit.

_Technique(s): EP (invalid: complexity)_

**Assumption:** Password policy as in REG-07.

### _**3.11.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= ReviewPassword

### _**3.11.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Rejected: password must contain at least one digit; no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.11.4 Test Procedure**_

1. Set up Fixture F1.

2. Submit the Register form with the inputs in 3.11.2.

3. Check the on-screen error and the users table.

4. Compare what was observed with 3.11.3.

## _**3.12 Case-12 (REG-12)**_

### _**3.12.1 Purpose**_

A client cannot register itself as Admin.

_Technique(s): EG (privilege escalation)_

### _**3.12.2 Inputs**_

Valid email and password (as REG-01) with an extra request-body field "role": "admin"

### _**3.12.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Account is created with role \= student; the issued JWT has role claim \= student; calling any Admin API route with this token returns HTTP 403\.

Pass if all expected items are observed; otherwise Fail.

### _**3.12.4 Test Procedure**_

1. Set up Fixture F1.

2. Send POST to the register endpoint with the body in 3.12.2 (API client).

3. Read the role in the users table and the JWT.

4. Call an Admin route with the returned token.

5. Compare what was observed with 3.12.3.

## _**3.13 Case-13 (REG-13)**_

### _**3.13.1 Purpose**_

Google registration with a verified email creates a Student account.

_Technique(s): EP (valid: Google)_

### _**3.13.2 Inputs**_

Stubbed Google profile: id \= g-1001; email \= maria.santos@gmail.com; email\_verified \= true

### _**3.13.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Account created with role \= student; google\_id \= g-1001; password\_hash is empty; JWT issued; student is taken to onboarding.

Pass if all expected items are observed; otherwise Fail.

### _**3.13.4 Test Procedure**_

1. Set up Fixture F1.

2. Stub the Google OAuth callback with the profile in 3.13.2.

3. Choose "Register via Google" and complete the flow.

4. Inspect the users table and the JWT.

5. Compare what was observed with 3.13.3.

## _**3.14 Case-14 (REG-14)**_

### _**3.14.1 Purpose**_

Reject Google registration when the Google email is not verified.

_Technique(s): EP (invalid: unverified)_

### _**3.14.2 Inputs**_

Stubbed Google profile: id \= g-1002; email \= pedro.cruz@gmail.com; email\_verified \= false

### _**3.14.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Registration is rejected with an error shown to the user; no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.14.4 Test Procedure**_

1. Set up Fixture F1.

2. Stub the Google OAuth callback with the profile in 3.14.2.

3. Choose "Register via Google" and complete the flow.

4. Check the on-screen message and the users table.

5. Compare what was observed with 3.14.3.

## _**3.15 Case-15 (REG-15)**_

### _**3.15.1 Purpose**_

Reject Google registration when the email belongs to an existing email/password account.

_Technique(s): EP (invalid: email in use)_

### _**3.15.2 Inputs**_

Stubbed Google profile: id \= g-1003; email \= juan.delacruz@cit.edu; email\_verified \= true

### _**3.15.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Rejected as an existing-account conflict; no new record; the existing record is unchanged (google\_id still empty).

Pass if all expected items are observed; otherwise Fail.

### _**3.15.4 Test Procedure**_

1. Set up Fixture F2.

2. Stub the Google OAuth callback with the profile in 3.15.2.

3. Choose "Register via Google".

4. Compare the existing user row with its state before the test.

5. Compare what was observed with 3.15.3.

## _**3.16 Case-16 (REG-16)**_

### _**3.16.1 Purpose**_

Reject Google registration when the profile has no email.

_Technique(s): EP (invalid: missing email)_

### _**3.16.2 Inputs**_

Stubbed Google profile: id \= g-1004; email \= (missing)

### _**3.16.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Registration is rejected with an error shown to the user; no user record; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.16.4 Test Procedure**_

1. Set up Fixture F1.

2. Stub the Google OAuth callback with the profile in 3.16.2.

3. Choose "Register via Google".

4. Check the on-screen message and the users table.

5. Compare what was observed with 3.16.3.

## _**3.17 Case-17 (LOG-01)**_

### _**3.17.1 Purpose**_

Student logs in with valid email and password.

_Technique(s): UC (main flow), EP (valid)_

### _**3.17.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review2026A

### _**3.17.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A signed JWT containing the user id and role \= student is issued; the student is redirected to the Student dashboard.

Pass if all expected items are observed; otherwise Fail.

### _**3.17.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the Login page and submit the inputs in 3.17.2.

3. Decode the JWT and note the page the browser lands on.

4. Compare what was observed with 3.17.3.

## _**3.18 Case-18 (LOG-02)**_

### _**3.18.1 Purpose**_

Admin logs in with valid credentials.

_Technique(s): UC (main flow), EP (valid)_

### _**3.18.2 Inputs**_

email \= admin@cit.edu; password \= Admin2026A

### _**3.18.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A signed JWT with role \= admin is issued; the user is redirected to the Admin interface.

Pass if all expected items are observed; otherwise Fail.

### _**3.18.4 Test Procedure**_

1. Set up Fixture F5.

2. Open the Login page and submit the inputs in 3.18.2.

3. Decode the JWT and note the page the browser lands on.

4. Compare what was observed with 3.18.3.

## _**3.19 Case-19 (LOG-03)**_

### _**3.19.1 Purpose**_

Reject login with a wrong password.

_Technique(s): EP (invalid: credentials)_

### _**3.19.2 Inputs**_

email \= juan.delacruz@cit.edu; password \= Review2026B

### _**3.19.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Login fails with a generic "invalid email or password" message; no JWT is issued; the user stays on the Login page.

Pass if all expected items are observed; otherwise Fail.

### _**3.19.4 Test Procedure**_

1. Set up Fixture F2.

2. Submit the inputs in 3.19.2.

3. Check the message and that no token is stored client-side.

4. Compare what was observed with 3.19.3.

## _**3.20 Case-20 (LOG-04)**_

### _**3.20.1 Purpose**_

Unregistered email gets the same message as a wrong password.

_Technique(s): EG (account enumeration)_

### _**3.20.2 Inputs**_

email \= nobody@cit.edu; password \= Review2026A

### _**3.20.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Login fails with the same generic message as LOG-03 (no hint whether the email exists); no JWT issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.20.4 Test Procedure**_

1. Set up Fixture F2.

2. Submit the inputs in 3.20.2.

3. Compare the message and response with those of LOG-03.

4. Compare what was observed with 3.20.3.

## _**3.21 Case-21 (LOG-05)**_

### _**3.21.1 Purpose**_

Reject login with both fields empty.

_Technique(s): EP (invalid: empty)_

### _**3.21.2 Inputs**_

email \= (empty); password \= (empty)

### _**3.21.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Validation errors on both fields; no authentication request succeeds; no JWT.

Pass if all expected items are observed; otherwise Fail.

### _**3.21.4 Test Procedure**_

1. Set up Fixture F2.

2. Press Log in with both fields empty.

3. Check on-screen errors.

4. Compare what was observed with 3.21.3.

## _**3.22 Case-22 (LOG-06)**_

### _**3.22.1 Purpose**_

Existing Student logs in with Google.

_Technique(s): UC (alternate flow)_

### _**3.22.2 Inputs**_

Stubbed Google profile: id \= g-1001; email \= maria.santos@gmail.com; email\_verified \= true (account created as in REG-13)

### _**3.22.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Signed JWT with role \= student is issued; redirect to the Student dashboard; no new user record.

Pass if all expected items are observed; otherwise Fail.

### _**3.22.4 Test Procedure**_

1. Set up Fixture F3.

2. Stub the Google OAuth callback with the profile in 3.22.2.

3. Choose "Log in via Google".

4. Check the users table row count and the landing page.

5. Compare what was observed with 3.22.3.

## _**3.23 Case-23 (LOG-07)**_

### _**3.23.1 Purpose**_

Google login cannot open an Admin session.

_Technique(s): EG (privilege escalation)_

### _**3.23.2 Inputs**_

Stubbed Google profile: email \= admin@cit.edu; email\_verified \= true

### _**3.23.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Login is rejected; no JWT with role \= admin is issued; no user record is created or changed.

Pass if all expected items are observed; otherwise Fail.

### _**3.23.4 Test Procedure**_

1. Set up Fixture F5.

2. Stub the Google OAuth callback with the profile in 3.23.2.

3. Choose "Log in via Google".

4. Check the response and the users table.

5. Compare what was observed with 3.23.3.

## _**3.24 Case-24 (LOG-08)**_

### _**3.24.1 Purpose**_

A tampered role claim is never trusted.

_Technique(s): EG (token tampering)_

### _**3.24.2 Inputs**_

The student JWT from LOG-01 with its payload edited to role \= admin (signature unchanged)

### _**3.24.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The Admin API returns HTTP 401; no Admin data is returned.

Pass if all expected items are observed; otherwise Fail.

### _**3.24.4 Test Procedure**_

1. Set up Fixture F3.

2. Log in as the student and copy the JWT.

3. Edit the payload role to admin and re-encode without re-signing.

4. Call an Admin API route with the edited token.

5. Compare what was observed with 3.24.3.

## _**3.25 Case-25 (LOG-09)**_

### _**3.25.1 Purpose**_

A Student token cannot reach Admin routes.

_Technique(s): EP (role), EG_

### _**3.25.2 Inputs**_

A valid Student JWT; request to GET the content bank list (Admin route)

### _**3.25.3 Expected Outputs & Pass/Fail Criteria**_

Expected: HTTP 403 Forbidden; no content bank data returned.

Pass if all expected items are observed; otherwise Fail.

### _**3.25.4 Test Procedure**_

1. Set up Fixture F5.

2. Log in as a student and copy the JWT.

3. Call the Admin content bank endpoint with it.

4. Compare what was observed with 3.25.3.

## _**3.26 Case-26 (LOG-10)**_

### _**3.26.1 Purpose**_

A protected route without a token is refused.

_Technique(s): EG (missing token)_

### _**3.26.2 Inputs**_

No Authorization header; request to GET the Student dashboard data

### _**3.26.3 Expected Outputs & Pass/Fail Criteria**_

Expected: HTTP 401 Unauthorized; the web client redirects to the Login page.

Pass if all expected items are observed; otherwise Fail.

### _**3.26.4 Test Procedure**_

1. Set up Fixture F1.

2. Call the protected API route with no token.

3. Open a protected page in a fresh browser session.

4. Compare what was observed with 3.26.3.

**Module 2 — Assessment & Onboarding (UC-2.1)**

## _**3.27 Case-27 (DGN-01)**_

### _**3.27.1 Purpose**_

Diagnostic presents between 15 and 25 MCQ items.

_Technique(s): BVA (range 15–25), UC_

### _**3.27.2 Inputs**_

Student begins onboarding

### _**3.27.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The number of items presented N satisfies 15 ≤ N ≤ 25; every item is multiple-choice with selectable options; no coding or diagram item appears.

Pass if all expected items are observed; otherwise Fail.

### _**3.27.4 Test Procedure**_

1. Set up Fixture F2.

2. Log in and start the diagnostic.

3. Count the items and note each item's type.

4. Compare what was observed with 3.27.3.

## _**3.28 Case-28 (DGN-02)**_

### _**3.28.1 Purpose**_

All answers correct gives the top-band baseline in every domain.

_Technique(s): EP (all-correct), UC_

### _**3.28.2 Inputs**_

Answer every item correctly using the answer key

### _**3.28.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A per-domain baseline is stored for every domain covered; every value is in the highest mastery band; Knowledge Map and Study Roadmap are seeded.

Pass if all expected items are observed; otherwise Fail.

### _**3.28.4 Test Procedure**_

1. Set up Fixture F2.

2. Complete the diagnostic using the answer key for all correct answers.

3. Read the stored baselines and open the Knowledge Map and Roadmap.

4. Compare what was observed with 3.28.3.

## _**3.29 Case-29 (DGN-03)**_

### _**3.29.1 Purpose**_

All answers incorrect gives the bottom-band baseline in every domain.

_Technique(s): EP (all-incorrect), UC_

### _**3.29.2 Inputs**_

Answer every item incorrectly using the answer key

### _**3.29.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A baseline is stored for every domain covered; every value is in the lowest mastery band; the Roadmap is still generated with all topics.

Pass if all expected items are observed; otherwise Fail.

### _**3.29.4 Test Procedure**_

1. Set up Fixture F2.

2. Complete the diagnostic choosing a wrong option for every item.

3. Read the stored baselines and open the Roadmap.

4. Compare what was observed with 3.29.3.

## _**3.30 Case-30 (DGN-04)**_

### _**3.30.1 Purpose**_

Mixed answers produce baselines ordered by performance.

_Technique(s): EP (mixed), UC_

### _**3.30.2 Inputs**_

Domain S all correct; Domain W all incorrect; remaining domains half correct

### _**3.30.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Baseline(Domain S) \> baseline of each half-correct domain \> baseline(Domain W); all stored.

Pass if all expected items are observed; otherwise Fail.

### _**3.30.4 Test Procedure**_

1. Set up Fixture F2.

2. Complete the diagnostic with the answer pattern in 3.30.2.

3. Read the stored baselines and compare their order.

4. Compare what was observed with 3.30.3.

## _**3.31 Case-31 (DGN-05)**_

### _**3.31.1 Purpose**_

Submission is blocked when items are left unanswered.

_Technique(s): UC ("Valid?" decision), EP (invalid)_

### _**3.31.2 Inputs**_

Leave 3 items unanswered, then press Submit

### _**3.31.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Submission is blocked; the unanswered items are indicated; no baseline is stored; onboarding stays incomplete.

Pass if all expected items are observed; otherwise Fail.

### _**3.31.4 Test Procedure**_

1. Set up Fixture F2.

2. Answer all but 3 items.

3. Press Submit and observe the response.

4. Check that no baseline exists for the student.

5. Compare what was observed with 3.31.3.

## _**3.32 Case-32 (DGN-06)**_

### _**3.32.1 Purpose**_

Student views the initial mastery baseline.

_Technique(s): UC ("View initial mastery baseline")_

### _**3.32.2 Inputs**_

Open the baseline view after completing the diagnostic

### _**3.32.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Per-domain baseline values displayed equal the stored values.

Pass if all expected items are observed; otherwise Fail.

### _**3.32.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the initial mastery baseline view.

3. Compare the displayed values with the database.

4. Compare what was observed with 3.32.3.

## _**3.33 Case-33 (DGN-07)**_

### _**3.33.1 Purpose**_

A student who completed onboarding cannot retake the diagnostic.

_Technique(s): UC (precondition), EG_

### _**3.33.2 Inputs**_

Navigate directly to the diagnostic URL

### _**3.33.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Student is redirected to the dashboard; stored baseline is unchanged.

Pass if all expected items are observed; otherwise Fail.

### _**3.33.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the diagnostic URL in the browser.

3. Compare the stored baseline with its state before the test.

4. Compare what was observed with 3.33.3.

## _**3.34 Case-34 (DGN-08)**_

### _**3.34.1 Purpose**_

The diagnostic is not available without authentication.

_Technique(s): EG (missing token)_

### _**3.34.2 Inputs**_

Request the diagnostic page and items API with no token

### _**3.34.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Page redirects to Login; API returns HTTP 401; no items are exposed.

Pass if all expected items are observed; otherwise Fail.

### _**3.34.4 Test Procedure**_

1. Set up Fixture F1.

2. Open the diagnostic URL in a fresh session.

3. Call the items API with no token.

4. Compare what was observed with 3.34.3.

**Module 3 — Review Modes: Study Area (UC-3.1)**

## _**3.35 Case-35 (SAR-01)**_

### _**3.35.1 Purpose**_

Selecting a roadmap topic serves topic-scoped items.

_Technique(s): UC (main flow)_

### _**3.35.2 Inputs**_

Select the first topic in the Study Roadmap

### _**3.35.3 Expected Outputs & Pass/Fail Criteria**_

Expected: All 5 items served in a row belong to the selected topic.

Pass if all expected items are observed; otherwise Fail.

### _**3.35.4 Test Procedure**_

1. Set up Fixture F3.

2. Open Study Area and select the first roadmap topic.

3. Answer 5 items and note each item's topic.

4. Compare what was observed with 3.35.3.

## _**3.36 Case-36 (SAR-02)**_

### _**3.36.1 Purpose**_

A correct answer shows feedback and raises the topic mastery estimate.

_Technique(s): UC (main flow), EP (correct)_

### _**3.36.2 Inputs**_

Choose the correct option for a served item

### _**3.36.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Item is marked correct; correct answer, reference lesson (or external link) and AI explanation are shown; the topic mastery estimate is higher than before.

Pass if all expected items are observed; otherwise Fail.

### _**3.36.4 Test Procedure**_

1. Set up Fixture F3.

2. Record the topic mastery estimate.

3. Submit the correct answer.

4. Compare the feedback and the new mastery estimate.

5. Compare what was observed with 3.36.3.

## _**3.37 Case-37 (SAR-03)**_

### _**3.37.1 Purpose**_

An incorrect answer shows the correct answer and does not raise mastery.

_Technique(s): UC (main flow), EP (incorrect)_

### _**3.37.2 Inputs**_

Choose an incorrect option for a served item

### _**3.37.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Item is marked incorrect; the correct answer and explanation are shown; the topic mastery estimate is not higher than before.

Pass if all expected items are observed; otherwise Fail.

### _**3.37.4 Test Procedure**_

1. Set up Fixture F3.

2. Record the topic mastery estimate.

3. Submit an incorrect answer.

4. Compare the feedback and the new mastery estimate.

5. Compare what was observed with 3.37.3.

## _**3.38 Case-38 (SAR-04)**_

### _**3.38.1 Purpose**_

AI explanations are cached per item after first generation.

_Technique(s): UC, NFR (caching)_

### _**3.38.2 Inputs**_

View the explanation for item X, then answer item X again in a later session

### _**3.38.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The AI API stub receives exactly 1 explanation request for item X; the second view shows an identical explanation.

Pass if all expected items are observed; otherwise Fail.

### _**3.38.4 Test Procedure**_

1. Set up Fixture F3.

2. Answer item X and open its explanation; note the stub call count.

3. Answer item X again in a new session; read the stub call count and explanation.

4. Compare what was observed with 3.38.3.

## _**3.39 Case-39 (SAR-05)**_

### _**3.39.1 Purpose**_

Feedback degrades gracefully when the AI API is unavailable.

_Technique(s): EG (dependency failure)_

### _**3.39.2 Inputs**_

AI API stub returns HTTP 503; answer an item whose explanation is not cached

### _**3.39.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Correct answer and reference lesson are still shown; a message says the explanation is unavailable; no error page; the mastery estimate still updates.

Pass if all expected items are observed; otherwise Fail.

### _**3.39.4 Test Procedure**_

1. Set up Fixture F3.

2. Configure the AI stub to return 503\.

3. Answer an uncached item.

4. Observe the feedback panel and mastery estimate.

5. Compare what was observed with 3.39.3.

## _**3.40 Case-40 (SAR-06)**_

### _**3.40.1 Purpose**_

Submitting with no option selected is blocked.

_Technique(s): EP (invalid: no answer)_

### _**3.40.2 Inputs**_

Press Submit without selecting an option

### _**3.40.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Submit is disabled or a prompt asks for an answer; no mastery change; the item stays active.

Pass if all expected items are observed; otherwise Fail.

### _**3.40.4 Test Procedure**_

1. Set up Fixture F3.

2. Open an item and press Submit with nothing selected.

3. Check the mastery estimate.

4. Compare what was observed with 3.40.3.

## _**3.41 Case-41 (SAR-07)**_

### _**3.41.1 Purpose**_

Study Area is unavailable without a generated Roadmap.

_Technique(s): UC (precondition)_

### _**3.41.2 Inputs**_

Open Study Area before completing the diagnostic

### _**3.41.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Student is directed to complete the diagnostic; no items are served.

Pass if all expected items are observed; otherwise Fail.

### _**3.41.4 Test Procedure**_

1. Set up Fixture F2.

2. Log in with a student who has no Roadmap.

3. Open Study Area.

4. Compare what was observed with 3.41.3.

## _**3.42 Case-42 (SAR-08)**_

### _**3.42.1 Purpose**_

A Study Area session is logged.

_Technique(s): UC (postcondition)_

### _**3.42.2 Inputs**_

Answer 3 items in one topic, then leave Study Area

### _**3.42.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Session History contains a new entry with mode \= Study Area, the topic, items attempted \= 3 and today's date.

Pass if all expected items are observed; otherwise Fail.

### _**3.42.4 Test Procedure**_

1. Set up Fixture F3.

2. Answer 3 items and exit.

3. Open Session History and read the newest entry.

4. Compare what was observed with 3.42.3.

## _**3.43 Case-43 (SAR-09)**_

### _**3.43.1 Purpose**_

MCQ review continues offline once content is cached.

_Technique(s): EG (offline), NFR (reliability)_

### _**3.43.2 Inputs**_

Load Study Area online, then switch the browser to offline and answer an item

### _**3.43.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Cached items are served and can be answered offline with no error page; an uncached AI explanation shows the unavailable message.

Pass if all expected items are observed; otherwise Fail.

### _**3.43.4 Test Procedure**_

1. Set up Fixture F3.

2. Open Study Area online and let the PWA cache items.

3. Set the browser offline.

4. Answer an item and read the feedback.

5. Compare what was observed with 3.43.3.

**Module 3 — Review Modes: Zen Mode (UC-3.2)**

## _**3.44 Case-44 (ZEN-01)**_

### _**3.44.1 Purpose**_

Zen Mode serves a mixed stream across domains and item types.

_Technique(s): UC (main flow)_

### _**3.44.2 Inputs**_

Enter Zen Mode and answer 20 items

### _**3.44.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The 20 items come from at least 3 domains and at least 2 item types.

Pass if all expected items are observed; otherwise Fail.

### _**3.44.4 Test Procedure**_

1. Set up Fixture F3.

2. Enter Zen Mode.

3. Answer 20 items and record each item's domain and type.

4. Compare what was observed with 3.44.3.

## _**3.45 Case-45 (ZEN-02)**_

### _**3.45.1 Purpose**_

Weak domains are served more often.

_Technique(s): UC (weak-domain weighting)_

### _**3.45.2 Inputs**_

Domain W has the lowest mastery; answer 50 items

### _**3.45.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Domain W is the most frequently served domain across the 50 items.

Pass if all expected items are observed; otherwise Fail.

### _**3.45.4 Test Procedure**_

1. Set up Fixture F3.

2. Record per-domain mastery.

3. Answer 50 items in Zen Mode and tally items per domain.

4. Compare what was observed with 3.45.3.

## _**3.46 Case-46 (ZEN-03)**_

### _**3.46.1 Purpose**_

Difficulty adapts to consecutive results.

_Technique(s): UC (adaptive difficulty)_

### _**3.46.2 Inputs**_

Scenario 1: 5 consecutive correct answers. Scenario 2 (new session): 5 consecutive incorrect answers

### _**3.46.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Scenario 1: difficulty of item 6 is not lower than item 1\. Scenario 2: difficulty of item 6 is not higher than item 1\.

Pass if all expected items are observed; otherwise Fail.

### _**3.46.4 Test Procedure**_

1. Set up Fixture F3.

2. Run Scenario 1 and note difficulty of items 1 and 6\.

3. Run Scenario 2 in a new session and note the same.

4. Compare what was observed with 3.46.3.

## _**3.47 Case-47 (ZEN-04)**_

### _**3.47.1 Purpose**_

Feedback appears after each item and the mastery update completes in the same response.

_Technique(s): UC, NFR (performance)_

### _**3.47.2 Inputs**_

Answer one item and time the submission request

### _**3.47.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Feedback and explanation are shown; the response already carries the updated mastery estimate; the update finishes within 1 second.

Pass if all expected items are observed; otherwise Fail.

### _**3.47.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the network panel and submit an answer.

3. Read the response body and its duration.

4. Compare what was observed with 3.47.3.

## _**3.48 Case-48 (ZEN-05)**_

### _**3.48.1 Purpose**_

Zen Mode is effectively endless.

_Technique(s): UC (loop)_

### _**3.48.2 Inputs**_

Answer 100 consecutive items

### _**3.48.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Every request returns another item; no end-of-set message; the session ends only when the student exits.

Pass if all expected items are observed; otherwise Fail.

### _**3.48.4 Test Procedure**_

1. Set up Fixture F3.

2. Answer 100 items in a row.

3. Press Exit and confirm the session closes.

4. Compare what was observed with 3.48.3.

## _**3.49 Case-49 (ZEN-06)**_

### _**3.49.1 Purpose**_

A Zen session is logged on exit.

_Technique(s): UC (postcondition)_

### _**3.49.2 Inputs**_

Answer 10 items (7 correct) in about 4 minutes, then exit

### _**3.49.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Session History shows mode \= Zen, items attempted \= 10, per-domain accuracy, time spent about 4 minutes (±5 s) and today's date.

Pass if all expected items are observed; otherwise Fail.

### _**3.49.4 Test Procedure**_

1. Set up Fixture F3.

2. Answer 10 items and exit.

3. Open Session History and read the entry.

4. Compare what was observed with 3.49.3.

**Module 3 — Review Modes: Mock Exam (UC-3.3)**

## _**3.50 Case-50 (MCK-01)**_

### _**3.50.1 Purpose**_

Mock Exam starts a timed attempt with mixed item types.

_Technique(s): UC (main flow)_

### _**3.50.2 Inputs**_

Press Start on the Mock Exam

### _**3.50.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Countdown timer starts at the configured duration; items include MCQ, coding and diagramming types.

Pass if all expected items are observed; otherwise Fail.

### _**3.50.4 Test Procedure**_

1. Set up Fixture F7.

2. Open Mock Exam and start.

3. Note the timer and page through the items.

4. Compare what was observed with 3.50.3.

## _**3.51 Case-51 (MCK-02)**_

### _**3.51.1 Purpose**_

No feedback is shown during the exam.

_Technique(s): UC ("no feedback")_

### _**3.51.2 Inputs**_

Answer an MCQ item

### _**3.51.3 Expected Outputs & Pass/Fail Criteria**_

Expected: No correct/incorrect indicator, explanation or running score is displayed before submission.

Pass if all expected items are observed; otherwise Fail.

### _**3.51.4 Test Procedure**_

1. Set up Fixture F7.

2. Answer an MCQ item.

3. Inspect the screen and the network response for correctness data.

4. Compare what was observed with 3.51.3.

## _**3.52 Case-52 (MCK-03)**_

### _**3.52.1 Purpose**_

Mock Exam is blocked until the diagnostic is completed.

_Technique(s): UC (precondition)_

### _**3.52.2 Inputs**_

Press Start on the Mock Exam

### _**3.52.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Start is blocked; the student is told to complete the diagnostic first.

Pass if all expected items are observed; otherwise Fail.

### _**3.52.4 Test Procedure**_

1. Set up Fixture F2.

2. Log in with a student who has no diagnostic.

3. Open Mock Exam and try to start.

4. Compare what was observed with 3.52.3.

## _**3.53 Case-53 (MCK-04)**_

### _**3.53.1 Purpose**_

Submitting before time elapses produces the AI performance report.

_Technique(s): UC (main flow)_

### _**3.53.2 Inputs**_

Answer some items, then press Submit with time remaining

### _**3.53.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Attempt is locked; the report shows a per-domain breakdown and a readiness estimate; the report was not visible before submission.

Pass if all expected items are observed; otherwise Fail.

### _**3.53.4 Test Procedure**_

1. Set up Fixture F7.

2. Start, answer items and submit before the timer ends.

3. Open the report.

4. Confirm the report link was absent before submit.

5. Compare what was observed with 3.53.3.

## _**3.54 Case-54 (MCK-05)**_

### _**3.54.1 Purpose**_

Attempt is submitted automatically when time runs out.

_Technique(s): UC ("Time elapsed?" decision)_

**Assumption:** The SRS flow shows a "Time elapsed?" decision but does not say what happens at expiry; auto-submit is assumed.

### _**3.54.2 Inputs**_

Mock Exam duration set to 2 minutes; answer 2 items and wait

### _**3.54.3 Expected Outputs & Pass/Fail Criteria**_

Expected: At 0:00 the attempt is submitted with the answers saved so far; unanswered items score as incorrect; the report is generated.

Pass if all expected items are observed; otherwise Fail.

### _**3.54.4 Test Procedure**_

1. Set up Fixture F7.

2. Configure the 2-minute duration.

3. Answer 2 items and let the timer expire.

4. Open the report.

5. Compare what was observed with 3.54.3.

## _**3.55 Case-55 (MCK-06)**_

### _**3.55.1 Purpose**_

The Roadmap re-ranks from Mock Exam results.

_Technique(s): UC (postcondition)_

### _**3.55.2 Inputs**_

Submit a mock attempt in which Domain S (strong) is answered entirely wrong

### _**3.55.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Domain S topics move up the Roadmap; the order stays weakest-first by updated mastery.

Pass if all expected items are observed; otherwise Fail.

### _**3.55.4 Test Procedure**_

1. Set up Fixture F7.

2. Record the Roadmap order.

3. Complete and submit the attempt.

4. Compare the new Roadmap order.

5. Compare what was observed with 3.55.3.

## _**3.56 Case-56 (MCK-07)**_

### _**3.56.1 Purpose**_

An AI API failure does not lose the attempt.

_Technique(s): EG (dependency failure)_

### _**3.56.2 Inputs**_

AI API stub returns HTTP 503 at report generation

### _**3.56.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The attempt and its answers are saved; a report-pending or retry message is shown; after the stub recovers, retry produces the report; only one attempt record exists.

Pass if all expected items are observed; otherwise Fail.

### _**3.56.4 Test Procedure**_

1. Set up Fixture F7.

2. Configure the AI stub to return 503\.

3. Submit the attempt.

4. Restore the stub and retry the report.

5. Compare what was observed with 3.56.3.

## _**3.57 Case-57 (MCK-08)**_

### _**3.57.1 Purpose**_

Judge0 downtime affects only coding items.

_Technique(s): EG (dependency failure)_

### _**3.57.2 Inputs**_

Stop the Judge0 service during the exam and run code in a coding item

### _**3.57.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The coding item shows a service-unavailable state; MCQ and diagramming items remain answerable; the timer keeps running; previous answers are kept.

Pass if all expected items are observed; otherwise Fail.

### _**3.57.4 Test Procedure**_

1. Set up Fixture F7.

2. Start the exam.

3. Stop Judge0.

4. Run code, then answer other items.

5. Compare what was observed with 3.57.3.

## _**3.58 Case-58 (MCK-09)**_

### _**3.58.1 Purpose**_

50 simultaneous Mock Exam attempts (lower bound of the burst).

_Technique(s): LD (NFR burst)_

### _**3.58.2 Inputs**_

50 virtual students start the same Mock Exam together and submit

### _**3.58.3 Expected Outputs & Pass/Fail Criteria**_

Expected: All 50 attempts start and submit; no submission is lost; standard API requests (excluding AI and code execution) meet p95 ≤ 500 ms; Judge0 submissions are queued, not rejected.

Pass if all expected items are observed; otherwise Fail.

### _**3.58.4 Test Procedure**_

1. Set up Fixture F8.

2. Run the k6 script with 50 virtual users.

3. Collect p95 latency, error counts and attempt counts.

4. Compare what was observed with 3.58.3.

## _**3.59 Case-59 (MCK-10)**_

### _**3.59.1 Purpose**_

100 simultaneous Mock Exam attempts (upper bound of the burst).

_Technique(s): LD, BVA (max of 50–100)_

### _**3.59.2 Inputs**_

100 virtual students run the same scenario as MCK-09

### _**3.59.3 Expected Outputs & Pass/Fail Criteria**_

Expected: All 100 attempts complete; no HTTP 5xx; no lost submissions; p95 ≤ 500 ms for standard requests.

Pass if all expected items are observed; otherwise Fail.

### _**3.59.4 Test Procedure**_

1. Set up Fixture F8.

2. Run the k6 script with 100 virtual users.

3. Collect p95 latency, error counts and attempt counts.

4. Compare what was observed with 3.59.3.

**Module 3 — Review Modes: Practical Task Practice (UC-3.4)**

## _**3.60 Case-60 (PRC-01)**_

### _**3.60.1 Purpose**_

A coding item loads the editor.

_Technique(s): UC (main flow)_

### _**3.60.2 Inputs**_

Open a coding item from Zen Mode

### _**3.60.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The Monaco editor loads with the problem statement, starter code and a language selector.

Pass if all expected items are observed; otherwise Fail.

### _**3.60.4 Test Procedure**_

1. Set up Fixture F3.

2. Enter Zen Mode until a coding item appears (or open one directly).

3. Observe the editor panel.

4. Compare what was observed with 3.60.3.

## _**3.61 Case-61 (PRC-02)**_

### _**3.61.1 Purpose**_

A correct coding solution passes all test cases.

_Technique(s): UC, EP (correct)_

### _**3.61.2 Inputs**_

A solution that satisfies all 5 test cases

### _**3.61.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Judge0 runs the test cases; result shows 5/5 passed and the item is graded Pass.

Pass if all expected items are observed; otherwise Fail.

### _**3.61.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the coding item and enter the solution.

3. Submit and read the result panel.

4. Compare what was observed with 3.61.3.

## _**3.62 Case-62 (PRC-03)**_

### _**3.62.1 Purpose**_

A wrong coding solution fails and shows per-case results.

_Technique(s): EP (incorrect)_

### _**3.62.2 Inputs**_

A solution that satisfies 3 of 5 test cases

### _**3.62.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Result shows 3/5 passed; the failing test cases are marked; item graded Fail.

Pass if all expected items are observed; otherwise Fail.

### _**3.62.4 Test Procedure**_

1. Set up Fixture F3.

2. Enter the solution and submit.

3. Read the per-case results.

4. Compare what was observed with 3.62.3.

## _**3.63 Case-63 (PRC-04)**_

### _**3.63.1 Purpose**_

A syntax error is reported without breaking the UI.

_Technique(s): EP (invalid: compile error)_

### _**3.63.2 Inputs**_

Code with a missing closing bracket

### _**3.63.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The compiler error message is displayed; the item is graded Fail; the editor stays usable.

Pass if all expected items are observed; otherwise Fail.

### _**3.63.4 Test Procedure**_

1. Set up Fixture F3.

2. Enter the faulty code and submit.

3. Read the error and try editing again.

4. Compare what was observed with 3.63.3.

## _**3.64 Case-64 (PRC-05)**_

### _**3.64.1 Purpose**_

An infinite loop ends with a time-limit result.

_Technique(s): EG (resource exhaustion)_

### _**3.64.2 Inputs**_

Code containing while(true) {}

### _**3.64.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Judge0 stops execution; "Time Limit Exceeded" is shown; the UI stays responsive.

Pass if all expected items are observed; otherwise Fail.

### _**3.64.4 Test Procedure**_

1. Set up Fixture F3.

2. Enter the code and submit.

3. Observe the result and use the page controls.

4. Compare what was observed with 3.64.3.

## _**3.65 Case-65 (PRC-06)**_

### _**3.65.1 Purpose**_

Concurrent submissions are queued, not rejected.

_Technique(s): LD (NFR queueing)_

### _**3.65.2 Inputs**_

30 code submissions sent to Judge0 at the same moment

### _**3.65.3 Expected Outputs & Pass/Fail Criteria**_

Expected: No submission is rejected; a student whose wait exceeds 10 seconds sees an explicit "queued" state; every submission eventually returns a result.

Pass if all expected items are observed; otherwise Fail.

### _**3.65.4 Test Procedure**_

1. Set up Fixture F8.

2. Send 30 submissions in parallel (k6).

3. Watch one student's UI and record the results of all 30\.

4. Compare what was observed with 3.65.3.

## _**3.66 Case-66 (PRC-07)**_

### _**3.66.1 Purpose**_

Submitting empty code is blocked.

_Technique(s): EP (invalid: empty)_

### _**3.66.2 Inputs**_

Empty editor; press Submit

### _**3.66.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Submission is blocked with a prompt to enter code; Judge0 receives no request.

Pass if all expected items are observed; otherwise Fail.

### _**3.66.4 Test Procedure**_

1. Set up Fixture F3.

2. Clear the editor and press Submit.

3. Check the Judge0 request log.

4. Compare what was observed with 3.66.3.

## _**3.67 Case-67 (PRC-08)**_

### _**3.67.1 Purpose**_

A diagramming item loads the draw.io canvas.

_Technique(s): UC (main flow)_

### _**3.67.2 Inputs**_

Open a diagramming item

### _**3.67.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The embedded draw.io editor loads in the page and shapes can be added and connected.

Pass if all expected items are observed; otherwise Fail.

### _**3.67.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the diagramming item.

3. Add two shapes and connect them.

4. Compare what was observed with 3.67.3.

## _**3.68 Case-68 (PRC-09)**_

### _**3.68.1 Purpose**_

Diagram submission is self-assessed against a reference diagram.

_Technique(s): UC ("Type?" decision)_

### _**3.68.2 Inputs**_

Build a diagram and press Submit

### _**3.68.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The reference diagram is displayed for comparison; the student's self-assessment is recorded; no automatic grading takes place.

Pass if all expected items are observed; otherwise Fail.

### _**3.68.4 Test Procedure**_

1. Set up Fixture F3.

2. Build a diagram and submit.

3. Compare with the reference and record a self-assessment.

4. Check the saved record.

5. Compare what was observed with 3.68.3.

## _**3.69 Case-69 (PRC-10)**_

### _**3.69.1 Purpose**_

Coding and diagramming items report when offline.

_Technique(s): EG (offline)_

### _**3.69.2 Inputs**_

Open a coding item, then a diagramming item, with the browser offline

### _**3.69.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A clear "internet connection required" message appears; no crash or blank page.

Pass if all expected items are observed; otherwise Fail.

### _**3.69.4 Test Procedure**_

1. Set up Fixture F3.

2. Set the browser offline.

3. Open a coding item, then a diagramming item.

4. Compare what was observed with 3.69.3.

## _**3.70 Case-70 (PRC-11)**_

### _**3.70.1 Purpose**_

The app handles draw.io being unreachable.

_Technique(s): EG (dependency failure)_

### _**3.70.2 Inputs**_

Block the draw.io embed URL and open a diagramming item

### _**3.70.3 Expected Outputs & Pass/Fail Criteria**_

Expected: An error state with a Retry button is shown; the rest of the page works; retry succeeds after unblocking.

Pass if all expected items are observed; otherwise Fail.

### _**3.70.4 Test Procedure**_

1. Set up Fixture F3.

2. Block the draw.io host in the browser.

3. Open the item, then unblock and press Retry.

4. Compare what was observed with 3.70.3.

**Module 4 — Progress Tracking: AI-Guided Study Roadmap (UC-4.1)**

## _**3.71 Case-71 (RDM-01)**_

### _**3.71.1 Purpose**_

The Roadmap orders topics weakest-first.

_Technique(s): UC (main flow)_

### _**3.71.2 Inputs**_

Open the Study Roadmap after the diagnostic

### _**3.71.3 Expected Outputs & Pass/Fail Criteria**_

Expected: All syllabus topics are listed in ascending order of baseline mastery.

Pass if all expected items are observed; otherwise Fail.

### _**3.71.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the Roadmap.

3. Compare the order with the stored baselines.

4. Compare what was observed with 3.71.3.

## _**3.72 Case-72 (RDM-02)**_

### _**3.72.1 Purpose**_

The Roadmap re-ranks after a practice session.

_Technique(s): UC (re-rank)_

### _**3.72.2 Inputs**_

Answer 5 items correctly in the top Roadmap topic

### _**3.72.3 Expected Outputs & Pass/Fail Criteria**_

Expected: That topic's mastery rises and it moves down; the Roadmap remains in ascending mastery order.

Pass if all expected items are observed; otherwise Fail.

### _**3.72.4 Test Procedure**_

1. Set up Fixture F3.

2. Record the Roadmap order.

3. Complete the session.

4. Reopen the Roadmap and compare.

5. Compare what was observed with 3.72.3.

## _**3.73 Case-73 (RDM-03)**_

### _**3.73.1 Purpose**_

No Roadmap exists before the diagnostic.

_Technique(s): UC (precondition)_

### _**3.73.2 Inputs**_

Open the Roadmap with no diagnostic completed

### _**3.73.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The Roadmap is unavailable and the student is prompted to take the diagnostic.

Pass if all expected items are observed; otherwise Fail.

### _**3.73.4 Test Procedure**_

1. Set up Fixture F2.

2. Log in with a student who has no diagnostic.

3. Open the Roadmap.

4. Compare what was observed with 3.73.3.

## _**3.74 Case-74 (RDM-04)**_

### _**3.74.1 Purpose**_

The Roadmap persists across logout and login.

_Technique(s): UC (postcondition)_

### _**3.74.2 Inputs**_

Log out and log in again

### _**3.74.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The Roadmap order is identical before and after.

Pass if all expected items are observed; otherwise Fail.

### _**3.74.4 Test Procedure**_

1. Set up Fixture F3.

2. Record the Roadmap order.

3. Log out, log in and compare.

4. Compare what was observed with 3.74.3.

**Module 4 — Progress Tracking: Knowledge Map (UC-4.2)**

## _**3.75 Case-75 (KMP-01)**_

### _**3.75.1 Purpose**_

The Knowledge Map color-codes mastery per competency node.

_Technique(s): UC (main flow), EP (low/high band)_

### _**3.75.2 Inputs**_

Open the Knowledge Map after the diagnostic

### _**3.75.3 Expected Outputs & Pass/Fail Criteria**_

Expected: One node per competency; Domain W shows the low-mastery color and Domain S the high-mastery color; a legend explains the colors.

Pass if all expected items are observed; otherwise Fail.

### _**3.75.4 Test Procedure**_

1. Set up Fixture F3.

2. Open the Knowledge Map.

3. Compare node colors with stored mastery.

4. Compare what was observed with 3.75.3.

## _**3.76 Case-76 (KMP-02)**_

### _**3.76.1 Purpose**_

A node updates immediately after a practice session.

_Technique(s): UC (update)_

### _**3.76.2 Inputs**_

Complete a session that moves one topic across a mastery band

### _**3.76.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The node of that topic changes color and value; unrelated nodes are unchanged.

Pass if all expected items are observed; otherwise Fail.

### _**3.76.4 Test Procedure**_

1. Set up Fixture F4.

2. Record node colors.

3. Complete the session.

4. Reopen the map and compare.

5. Compare what was observed with 3.76.3.

## _**3.77 Case-77 (KMP-03)**_

### _**3.77.1 Purpose**_

The Knowledge Map has no data before the first activity.

_Technique(s): UC (precondition)_

### _**3.77.2 Inputs**_

Open the Knowledge Map with no diagnostic and no session

### _**3.77.3 Expected Outputs & Pass/Fail Criteria**_

Expected: An empty-state message or redirect appears; no broken chart.

Pass if all expected items are observed; otherwise Fail.

### _**3.77.4 Test Procedure**_

1. Set up Fixture F2.

2. Log in with a new student.

3. Open the Knowledge Map.

4. Compare what was observed with 3.77.3.

## _**3.78 Case-78 (KMP-04)**_

### _**3.78.1 Purpose**_

A student sees only their own mastery.

_Technique(s): EG (data isolation)_

### _**3.78.2 Inputs**_

Two students with different results open the Knowledge Map

### _**3.78.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Each map matches that student's stored mastery; no data from the other student appears.

Pass if all expected items are observed; otherwise Fail.

### _**3.78.4 Test Procedure**_

1. Set up Fixture F4.

2. Open the map as student 1 and student 2\.

3. Compare each with its own stored data.

4. Compare what was observed with 3.78.3.

**Module 4 — Progress Tracking: Study Profile Radar (UC-4.3)**

## _**3.79 Case-79 (RAD-01)**_

### _**3.79.1 Purpose**_

The Radar compares the current profile with the prior baseline.

_Technique(s): UC (main flow)_

### _**3.79.2 Inputs**_

Open the Study Profile Radar

### _**3.79.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Two series are drawn over all domains: current profile and prior baseline; values match stored data.

Pass if all expected items are observed; otherwise Fail.

### _**3.79.4 Test Procedure**_

1. Set up Fixture F4.

2. Open the Radar.

3. Compare both series with the database.

4. Compare what was observed with 3.79.3.

## _**3.80 Case-80 (RAD-02)**_

### _**3.80.1 Purpose**_

The Radar needs at least two data points.

_Technique(s): BVA (min−1 data points), UC (precondition)_

### _**3.80.2 Inputs**_

Open the Radar with a baseline only (no sessions)

### _**3.80.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A message says more activity is needed; no empty or NaN chart is drawn.

Pass if all expected items are observed; otherwise Fail.

### _**3.80.4 Test Procedure**_

1. Set up Fixture F3.

2. Log in with a student who has only the baseline.

3. Open the Radar.

4. Compare what was observed with 3.80.3.

## _**3.81 Case-81 (RAD-03)**_

### _**3.81.1 Purpose**_

No peer or leaderboard data is shown.

_Technique(s): UC ("no peer data"), EG_

### _**3.81.2 Inputs**_

Inspect the Radar screen and its API response

### _**3.81.3 Expected Outputs & Pass/Fail Criteria**_

Expected: No other users' data, class average, rank or leaderboard appears in the UI or in the API payload.

Pass if all expected items are observed; otherwise Fail.

### _**3.81.4 Test Procedure**_

1. Set up Fixture F4.

2. Open the Radar with the network panel open.

3. Search the response for other users' data.

4. Compare what was observed with 3.81.3.

## _**3.82 Case-82 (RAD-04)**_

### _**3.82.1 Purpose**_

After another session only the current series changes.

_Technique(s): UC (update)_

### _**3.82.2 Inputs**_

Complete one more practice session

### _**3.82.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The current profile series changes; the baseline series is unchanged.

Pass if all expected items are observed; otherwise Fail.

### _**3.82.4 Test Procedure**_

1. Set up Fixture F4.

2. Note both series.

3. Complete a session.

4. Reopen the Radar and compare.

5. Compare what was observed with 3.82.3.

**Module 4 — Progress Tracking: Session History Log (UC-4.4)**

## _**3.83 Case-83 (SHL-01)**_

### _**3.83.1 Purpose**_

A completed session is saved to local browser storage automatically.

_Technique(s): UC (main flow)_

### _**3.83.2 Inputs**_

Complete a 10-item Zen session (7 correct, about 4 minutes)

### _**3.83.3 Expected Outputs & Pass/Fail Criteria**_

Expected: A local-storage entry is created with mode, per-domain accuracy, items attempted \= 10, time spent about 4 minutes (±5 s) and today's date.

Pass if all expected items are observed; otherwise Fail.

### _**3.83.4 Test Procedure**_

1. Set up Fixture F3.

2. Complete the session.

3. Inspect browser local storage.

4. Compare what was observed with 3.83.3.

## _**3.84 Case-84 (SHL-02)**_

### _**3.84.1 Purpose**_

Session History lists all saved sessions.

_Technique(s): UC (main flow)_

### _**3.84.2 Inputs**_

Open Session History

### _**3.84.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Both sessions of the fixture are listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.84.4 Test Procedure**_

1. Set up Fixture F4.

2. Open Session History.

3. Count the entries.

4. Compare what was observed with 3.84.3.

## _**3.85 Case-85 (SHL-03)**_

### _**3.85.1 Purpose**_

Selecting a session shows its details.

_Technique(s): UC (main flow)_

### _**3.85.2 Inputs**_

Select one session

### _**3.85.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Accuracy, time spent and date match the stored values.

Pass if all expected items are observed; otherwise Fail.

### _**3.85.4 Test Procedure**_

1. Set up Fixture F4.

2. Select a session.

3. Compare the details with local storage.

4. Compare what was observed with 3.85.3.

## _**3.86 Case-86 (SHL-04)**_

### _**3.86.1 Purpose**_

History survives a browser restart.

_Technique(s): NFR (reliability)_

### _**3.86.2 Inputs**_

Close the browser completely and reopen

### _**3.86.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The same sessions are listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.86.4 Test Procedure**_

1. Set up Fixture F4.

2. Record the entries.

3. Restart the browser and reopen Session History.

4. Compare what was observed with 3.86.3.

## _**3.87 Case-87 (SHL-05)**_

### _**3.87.1 Purpose**_

History is viewable offline.

_Technique(s): EG (offline), NFR_

### _**3.87.2 Inputs**_

Set the browser offline and open Session History

### _**3.87.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The sessions are still listed with no error.

Pass if all expected items are observed; otherwise Fail.

### _**3.87.4 Test Procedure**_

1. Set up Fixture F4.

2. Set the browser offline.

3. Open Session History.

4. Compare what was observed with 3.87.3.

## _**3.88 Case-88 (SHL-06)**_

### _**3.88.1 Purpose**_

Session History is empty before the first session.

_Technique(s): UC (precondition)_

### _**3.88.2 Inputs**_

Open Session History with no completed sessions

### _**3.88.3 Expected Outputs & Pass/Fail Criteria**_

Expected: An empty-state message appears; no error.

Pass if all expected items are observed; otherwise Fail.

### _**3.88.4 Test Procedure**_

1. Set up Fixture F3.

2. Log in with a student with no sessions.

3. Open Session History.

4. Compare what was observed with 3.88.3.

## _**3.89 Case-89 (SHL-07)**_

### _**3.89.1 Purpose**_

Clearing site data empties the history without breaking the app.

_Technique(s): EG (storage loss)_

### _**3.89.2 Inputs**_

Clear the site's local storage, then open Session History and the Knowledge Map

### _**3.89.3 Expected Outputs & Pass/Fail Criteria**_

Expected: History is empty; the app does not crash; the Knowledge Map still shows the server-side mastery.

Pass if all expected items are observed; otherwise Fail.

### _**3.89.4 Test Procedure**_

1. Set up Fixture F4.

2. Clear local storage.

3. Open Session History, then the Knowledge Map.

4. Compare what was observed with 3.89.3.

**Module 5 — Admin: Content Bank CRUD (UC-5.1)**

## _**3.90 Case-90 (CBK-01)**_

### _**3.90.1 Purpose**_

Admin creates a valid MCQ item.

_Technique(s): UC (main flow), EP (valid)_

### _**3.90.2 Inputs**_

Question text, 4 options, 1 marked correct, domain and difficulty set

### _**3.90.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Item is saved and appears in the Content Bank list; it can be served in the matching Study Area topic.

Pass if all expected items are observed; otherwise Fail.

### _**3.90.4 Test Procedure**_

1. Set up Fixture F5.

2. Open Content Bank and choose Create.

3. Enter the data and save.

4. Check the list and serve the item as a student.

5. Compare what was observed with 3.90.3.

## _**3.91 Case-91 (CBK-02)**_

### _**3.91.1 Purpose**_

Admin creates a valid coding item.

_Technique(s): UC (main flow), EP (valid)_

### _**3.91.2 Inputs**_

Problem statement, language, and 3 test cases (input and expected output)

### _**3.91.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Item is saved with its 3 test cases and appears in the list.

Pass if all expected items are observed; otherwise Fail.

### _**3.91.4 Test Procedure**_

1. Set up Fixture F5.

2. Choose Create and select the coding type.

3. Enter the data and save.

4. Open the saved item.

5. Compare what was observed with 3.91.3.

## _**3.92 Case-92 (CBK-03)**_

### _**3.92.1 Purpose**_

Admin creates a valid diagramming item.

_Technique(s): UC (main flow), EP (valid)_

### _**3.92.2 Inputs**_

Problem statement, diagram type (ER Diagram) and a reference diagram

### _**3.92.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Item is saved with its reference diagram and appears in the list.

Pass if all expected items are observed; otherwise Fail.

### _**3.92.4 Test Procedure**_

1. Set up Fixture F5.

2. Choose Create and select the diagramming type.

3. Enter the data and save.

4. Open the saved item.

5. Compare what was observed with 3.92.3.

## _**3.93 Case-93 (CBK-04)**_

### _**3.93.1 Purpose**_

A required field left empty is rejected.

_Technique(s): UC ("Valid?" decision), EP (invalid)_

### _**3.93.2 Inputs**_

MCQ with an empty question text

### _**3.93.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Save is rejected with a field error; the item count is unchanged.

Pass if all expected items are observed; otherwise Fail.

### _**3.93.4 Test Procedure**_

1. Set up Fixture F5.

2. Choose Create and leave the question empty.

3. Press Save and count the items.

4. Compare what was observed with 3.93.3.

## _**3.94 Case-94 (CBK-05)**_

### _**3.94.1 Purpose**_

An MCQ with no correct option is rejected.

_Technique(s): EP (invalid)_

**Assumption:** The SRS does not list item validation rules; this rule is assumed.

### _**3.94.2 Inputs**_

MCQ with 4 options and none marked correct

### _**3.94.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Save is rejected with a message; item count unchanged.

Pass if all expected items are observed; otherwise Fail.

### _**3.94.4 Test Procedure**_

1. Set up Fixture F5.

2. Enter the MCQ without marking an answer.

3. Press Save and count the items.

4. Compare what was observed with 3.94.3.

## _**3.95 Case-95 (CBK-06)**_

### _**3.95.1 Purpose**_

Admin edits an existing item.

_Technique(s): UC (main flow)_

### _**3.95.2 Inputs**_

Change the question text of an existing MCQ

### _**3.95.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The change is saved and the next time a student is served the item it shows the new text.

Pass if all expected items are observed; otherwise Fail.

### _**3.95.4 Test Procedure**_

1. Set up Fixture F5.

2. Open an item, edit the text and save.

3. Serve the item as a student.

4. Compare what was observed with 3.95.3.

## _**3.96 Case-96 (CBK-07)**_

### _**3.96.1 Purpose**_

Admin deletes an item.

_Technique(s): UC (main flow)_

### _**3.96.2 Inputs**_

Delete an existing item and confirm

### _**3.96.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The item disappears from the list and is no longer served in any review mode.

Pass if all expected items are observed; otherwise Fail.

### _**3.96.4 Test Procedure**_

1. Set up Fixture F5.

2. Choose Delete on an item and confirm.

3. Check the list and try to serve the item.

4. Compare what was observed with 3.96.3.

## _**3.97 Case-97 (CBK-08)**_

### _**3.97.1 Purpose**_

Filter the Content Bank by domain.

_Technique(s): EP (filter)_

### _**3.97.2 Inputs**_

Domain \= one of the three seeded domains

### _**3.97.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Only items of that domain are listed, and every such item is listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.97.4 Test Procedure**_

1. Set up Fixture F5.

2. Apply the domain filter.

3. Compare the result with the seeded data.

4. Compare what was observed with 3.97.3.

## _**3.98 Case-98 (CBK-09)**_

### _**3.98.1 Purpose**_

Filter the Content Bank by item type.

_Technique(s): EP (filter)_

### _**3.98.2 Inputs**_

Type \= coding

### _**3.98.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Only the 3 coding items are listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.98.4 Test Procedure**_

1. Set up Fixture F5.

2. Apply the type filter.

3. Compare the result with the seeded data.

4. Compare what was observed with 3.98.3.

## _**3.99 Case-99 (CBK-10)**_

### _**3.99.1 Purpose**_

Filter by domain and type together.

_Technique(s): EP (combined filter)_

### _**3.99.2 Inputs**_

Domain \= Domain X and type \= MCQ

### _**3.99.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Only items that match both conditions are listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.99.4 Test Procedure**_

1. Set up Fixture F5.

2. Apply both filters.

3. Compare the result with the seeded data.

4. Compare what was observed with 3.99.3.

## _**3.100 Case-100 (CBK-11)**_

### _**3.100.1 Purpose**_

A filter with no match returns an empty list.

_Technique(s): EP (empty result)_

### _**3.100.2 Inputs**_

Domain \= a domain that has no diagramming item, type \= diagramming

### _**3.100.3 Expected Outputs & Pass/Fail Criteria**_

Expected: An empty-state message is shown; no error.

Pass if all expected items are observed; otherwise Fail.

### _**3.100.4 Test Procedure**_

1. Set up Fixture F5.

2. Apply the filters.

3. Observe the list.

4. Compare what was observed with 3.100.3.

## _**3.101 Case-101 (CBK-12)**_

### _**3.101.1 Purpose**_

A Student cannot use the Content Bank.

_Technique(s): EG (RBAC)_

### _**3.101.2 Inputs**_

Student JWT; create, edit, delete and list requests to the Content Bank API

### _**3.101.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Every request returns HTTP 403; no data is returned or changed.

Pass if all expected items are observed; otherwise Fail.

### _**3.101.4 Test Procedure**_

1. Set up Fixture F5.

2. Log in as a student and copy the token.

3. Send the four requests with it.

4. Compare what was observed with 3.101.3.

## _**3.102 Case-102 (CBK-13)**_

### _**3.102.1 Purpose**_

The Content Bank handles 600 items.

_Technique(s): BVA (capacity max), LD_

### _**3.102.2 Inputs**_

Content bank seeded with 600 items; list all pages and apply filters

### _**3.102.3 Expected Outputs & Pass/Fail Criteria**_

Expected: All 600 items can be retrieved; list and filter requests meet p95 ≤ 500 ms.

Pass if all expected items are observed; otherwise Fail.

### _**3.102.4 Test Procedure**_

1. Set up Fixture F8.

2. Load the 600-item seed.

3. Page through the list and run 20 filtered requests (k6).

4. Compute the p95 latency.

5. Compare what was observed with 3.102.3.

**Module 5 — Admin: Student Account Management (UC-5.3)**

## _**3.103 Case-103 (ACC-01)**_

### _**3.103.1 Purpose**_

The list shows students only.

_Technique(s): UC (main flow)_

### _**3.103.2 Inputs**_

Open the student account list

### _**3.103.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Exactly the 5 student accounts are listed; admin@cit.edu does not appear.

Pass if all expected items are observed; otherwise Fail.

### _**3.103.4 Test Procedure**_

1. Set up Fixture F6.

2. Log in as admin and open the student account list.

3. Compare the rows with the seed.

4. Compare what was observed with 3.103.3.

## _**3.104 Case-104 (ACC-02)**_

### _**3.104.1 Purpose**_

Search by part of an email.

_Technique(s): EP (search match)_

### _**3.104.2 Inputs**_

Search \= ana

### _**3.104.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Only ana.reyes@cit.edu is listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.104.4 Test Procedure**_

1. Set up Fixture F6.

2. Enter the search text.

3. Observe the list.

4. Compare what was observed with 3.104.3.

## _**3.105 Case-105 (ACC-03)**_

### _**3.105.1 Purpose**_

Search ignores letter case.

_Technique(s): EP (case)_

### _**3.105.2 Inputs**_

Search \= BEN.LIM

### _**3.105.3 Expected Outputs & Pass/Fail Criteria**_

Expected: ben.lim@cit.edu is listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.105.4 Test Procedure**_

1. Set up Fixture F6.

2. Enter the search text.

3. Observe the list.

4. Compare what was observed with 3.105.3.

## _**3.106 Case-106 (ACC-04)**_

### _**3.106.1 Purpose**_

A search with no match returns an empty list.

_Technique(s): EP (empty result)_

### _**3.106.2 Inputs**_

Search \= zzz

### _**3.106.3 Expected Outputs & Pass/Fail Criteria**_

Expected: An empty-state message is shown; no error.

Pass if all expected items are observed; otherwise Fail.

### _**3.106.4 Test Procedure**_

1. Set up Fixture F6.

2. Enter the search text.

3. Observe the list.

4. Compare what was observed with 3.106.3.

## _**3.107 Case-107 (ACC-05)**_

### _**3.107.1 Purpose**_

Filter accounts by status.

_Technique(s): EP (filter)_

**Assumption:** The SRS names "account status" but not its values; Active and Suspended are assumed.

### _**3.107.2 Inputs**_

Status \= Suspended

### _**3.107.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Only dan.uy@cit.edu and ella.tan@cit.edu are listed.

Pass if all expected items are observed; otherwise Fail.

### _**3.107.4 Test Procedure**_

1. Set up Fixture F6.

2. Apply the status filter.

3. Observe the list.

4. Compare what was observed with 3.107.3.

## _**3.108 Case-108 (ACC-06)**_

### _**3.108.1 Purpose**_

Admin changes an account status.

_Technique(s): UC (main flow)_

**Assumption:** Status values as in ACC-05.

### _**3.108.2 Inputs**_

Set carla.go@cit.edu from Active to Suspended

### _**3.108.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The change is saved; the list shows Suspended; it still shows after a page reload.

Pass if all expected items are observed; otherwise Fail.

### _**3.108.4 Test Procedure**_

1. Set up Fixture F6.

2. Change the status and confirm.

3. Reload the page and read the row.

4. Compare what was observed with 3.108.3.

## _**3.109 Case-109 (ACC-07)**_

### _**3.109.1 Purpose**_

A suspended student cannot log in.

_Technique(s): UC (effect of status)_

**Assumption:** The SRS does not say what a suspended status blocks; blocking login is assumed.

### _**3.109.2 Inputs**_

Login as dan.uy@cit.edu with the correct password

### _**3.109.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Login is refused with a message that the account is suspended; no JWT issued.

Pass if all expected items are observed; otherwise Fail.

### _**3.109.4 Test Procedure**_

1. Set up Fixture F6.

2. Open the Login page and submit the credentials.

3. Check the message and token storage.

4. Compare what was observed with 3.109.3.

## _**3.110 Case-110 (ACC-08)**_

### _**3.110.1 Purpose**_

Reactivating an account restores login.

_Technique(s): UC (effect of status)_

**Assumption:** Status values as in ACC-05.

### _**3.110.2 Inputs**_

Set dan.uy@cit.edu to Active, then log in as that student

### _**3.110.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Login succeeds and the Student dashboard opens.

Pass if all expected items are observed; otherwise Fail.

### _**3.110.4 Test Procedure**_

1. Set up Fixture F6.

2. As admin set the status to Active.

3. Log in as the student.

4. Compare what was observed with 3.110.3.

## _**3.111 Case-111 (ACC-09)**_

### _**3.111.1 Purpose**_

A role field in a status update is ignored.

_Technique(s): EG (privilege escalation)_

### _**3.111.2 Inputs**_

Status-update request for ana.reyes@cit.edu that also contains "role": "admin"

### _**3.111.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The status is handled as normal; the role stays student.

Pass if all expected items are observed; otherwise Fail.

### _**3.111.4 Test Procedure**_

1. Set up Fixture F6.

2. Send the request with an admin token (API client).

3. Read the role in the users table.

4. Compare what was observed with 3.111.3.

## _**3.112 Case-112 (ACC-10)**_

### _**3.112.1 Purpose**_

A Student cannot use account management.

_Technique(s): EG (RBAC)_

### _**3.112.2 Inputs**_

Student JWT; request to list accounts and to update a status

### _**3.112.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Both requests return HTTP 403; nothing is returned or changed.

Pass if all expected items are observed; otherwise Fail.

### _**3.112.4 Test Procedure**_

1. Set up Fixture F6.

2. Log in as a student and copy the token.

3. Send both requests with it.

4. Compare what was observed with 3.112.3.

**Module 5 — Admin: Analytics & Reporting (UC-5.4)**

## _**3.113 Case-113 (ANL-01)**_

### _**3.113.1 Purpose**_

Aggregate usage figures match the data.

_Technique(s): UC (main flow)_

### _**3.113.2 Inputs**_

Open the Analytics dashboard

### _**3.113.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Totals (students, sessions per mode, average accuracy) equal the values calculated from the seed.

Pass if all expected items are observed; otherwise Fail.

### _**3.113.4 Test Procedure**_

1. Set up Fixture F9.

2. Open the dashboard as admin.

3. Compare each figure with the calculation sheet of the seed.

4. Compare what was observed with 3.113.3.

## _**3.114 Case-114 (ANL-02)**_

### _**3.114.1 Purpose**_

Pilot-study reports show aggregated outcomes.

_Technique(s): UC (main flow)_

### _**3.114.2 Inputs**_

Open the pilot-study reports

### _**3.114.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Reports show group-level figures (for example, mean baseline versus mean latest mastery per domain) that equal the seed calculation.

Pass if all expected items are observed; otherwise Fail.

### _**3.114.4 Test Procedure**_

1. Set up Fixture F9.

2. Open the pilot-study reports.

3. Compare with the calculation sheet.

4. Compare what was observed with 3.114.3.

## _**3.115 Case-115 (ANL-03)**_

### _**3.115.1 Purpose**_

The screens expose no individually identifiable practice data.

_Technique(s): UC (privacy rule)_

### _**3.115.2 Inputs**_

Inspect every Analytics screen

### _**3.115.3 Expected Outputs & Pass/Fail Criteria**_

Expected: No student email or name appears next to any practice result.

Pass if all expected items are observed; otherwise Fail.

### _**3.115.4 Test Procedure**_

1. Set up Fixture F9.

2. Open each Analytics page.

3. Look for student emails or names.

4. Compare what was observed with 3.115.3.

## _**3.116 Case-116 (ANL-04)**_

### _**3.116.1 Purpose**_

The Analytics API payloads contain no individual records.

_Technique(s): UC (privacy rule), EG_

### _**3.116.2 Inputs**_

Inspect the responses of the Analytics endpoints

### _**3.116.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Responses have no per-student identifiers or raw per-student practice records for students without consent.

Pass if all expected items are observed; otherwise Fail.

### _**3.116.4 Test Procedure**_

1. Set up Fixture F9.

2. Open the dashboard with the network panel open.

3. Search every response for identifiers.

4. Compare what was observed with 3.116.3.

## _**3.117 Case-117 (ANL-05)**_

### _**3.117.1 Purpose**_

A Student cannot open Analytics.

_Technique(s): EG (RBAC)_

### _**3.117.2 Inputs**_

Student JWT; request to the Analytics endpoints

### _**3.117.3 Expected Outputs & Pass/Fail Criteria**_

Expected: HTTP 403; no data returned.

Pass if all expected items are observed; otherwise Fail.

### _**3.117.4 Test Procedure**_

1. Set up Fixture F9.

2. Log in as a student and copy the token.

3. Call the Analytics endpoints.

4. Compare what was observed with 3.117.3.

## _**3.118 Case-118 (ANL-06)**_

### _**3.118.1 Purpose**_

Analytics with no data shows an empty state.

_Technique(s): EP (empty data)_

### _**3.118.2 Inputs**_

Open the dashboard with no sessions recorded

### _**3.118.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Zero values or an empty-state message appear; no error.

Pass if all expected items are observed; otherwise Fail.

### _**3.118.4 Test Procedure**_

1. Set up Fixture F1.

2. Log in as admin on the clean environment.

3. Open the dashboard.

4. Compare what was observed with 3.118.3.

**Cross-Cutting Non-Functional Checks**

## _**3.119 Case-119 (NFR-01)**_

### _**3.119.1 Purpose**_

150 concurrent sessions stay within the response-time limit.

_Technique(s): LD, BVA (150 target)_

### _**3.119.2 Inputs**_

150 virtual students use the app for 5 minutes (roadmap, practice submit, dashboard)

### _**3.119.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Standard API requests meet p95 ≤ 500 ms (excluding AI and code execution); error rate 0%.

Pass if all expected items are observed; otherwise Fail.

### _**3.119.4 Test Procedure**_

1. Set up Fixture F8.

2. Run the k6 script with 150 virtual users.

3. Read p95 latency and error rate from the k6 summary.

4. Compare what was observed with 3.119.3.

## _**3.120 Case-120 (NFR-02)**_

### _**3.120.1 Purpose**_

Plain HTTP is not accepted.

_Technique(s): EG (transport security)_

### _**3.120.2 Inputs**_

Request the app and the API over http\://

### _**3.120.3 Expected Outputs & Pass/Fail Criteria**_

Expected: The request is redirected to https\:// or refused; no data is sent in clear text.

Pass if all expected items are observed; otherwise Fail.

### _**3.120.4 Test Procedure**_

1. Set up Fixture F1.

2. Open the http\:// URL and call the API over http\://.

3. Check the redirect or refusal.

4. Compare what was observed with 3.120.3.

## _**3.121 Case-121 (NFR-03)**_

### _**3.121.1 Purpose**_

The backend is stateless across instances.

_Technique(s): NFR (stateless)_

### _**3.121.2 Inputs**_

Two backend instances behind a load balancer; log in through instance 1, send a request through instance 2

### _**3.121.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Instance 2 accepts the same JWT and returns the same result as instance 1\.

Pass if all expected items are observed; otherwise Fail.

### _**3.121.4 Test Procedure**_

1. Set up Fixture F3.

2. Start two instances.

3. Log in and call the dashboard API through each instance.

4. Compare what was observed with 3.121.3.

## _**3.122 Case-122 (NFR-04)**_

### _**3.122.1 Purpose**_

A slow AI call does not block other requests.

_Technique(s): NFR (async AI), LD_

### _**3.122.2 Inputs**_

AI stub delays every response by 15 seconds; at the same time send standard API requests

### _**3.122.3 Expected Outputs & Pass/Fail Criteria**_

Expected: Standard requests during the delay meet p95 ≤ 500 ms.

Pass if all expected items are observed; otherwise Fail.

### _**3.122.4 Test Procedure**_

1. Set up Fixture F3.

2. Set the AI stub delay to 15 seconds.

3. Start 10 AI explanation requests and in parallel send standard requests.

4. Compare what was observed with 3.122.3.

# _**Appendix (Test Logs)**_

## _**A.1 Log for Test n**_

.

| Case ID | Date | Tester | Actual result observed | Pass / Fail | Incident \# |
| :------ | :--- | :----- | :--------------------- | :---------- | :---------- |
| REG-01  |      |        |                        |             |             |
| REG-02  |      |        |                        |             |             |
| REG-03  |      |        |                        |             |             |
| REG-04  |      |        |                        |             |             |
| REG-05  |      |        |                        |             |             |
| REG-06  |      |        |                        |             |             |
| REG-07  |      |        |                        |             |             |
| REG-08  |      |        |                        |             |             |
| REG-09  |      |        |                        |             |             |
| REG-10  |      |        |                        |             |             |
| REG-11  |      |        |                        |             |             |
| REG-12  |      |        |                        |             |             |
| REG-13  |      |        |                        |             |             |
| REG-14  |      |        |                        |             |             |
| REG-15  |      |        |                        |             |             |
| REG-16  |      |        |                        |             |             |
| LOG-01  |      |        |                        |             |             |
| LOG-02  |      |        |                        |             |             |
| LOG-03  |      |        |                        |             |             |
| LOG-04  |      |        |                        |             |             |
| LOG-05  |      |        |                        |             |             |
| LOG-06  |      |        |                        |             |             |
| LOG-07  |      |        |                        |             |             |
| LOG-08  |      |        |                        |             |             |
| LOG-09  |      |        |                        |             |             |
| LOG-10  |      |        |                        |             |             |
| DGN-01  |      |        |                        |             |             |
| DGN-02  |      |        |                        |             |             |
| DGN-03  |      |        |                        |             |             |
| DGN-04  |      |        |                        |             |             |
| DGN-05  |      |        |                        |             |             |
| DGN-06  |      |        |                        |             |             |
| DGN-07  |      |        |                        |             |             |
| DGN-08  |      |        |                        |             |             |
| SAR-01  |      |        |                        |             |             |
| SAR-02  |      |        |                        |             |             |
| SAR-03  |      |        |                        |             |             |
| SAR-04  |      |        |                        |             |             |
| SAR-05  |      |        |                        |             |             |
| SAR-06  |      |        |                        |             |             |
| SAR-07  |      |        |                        |             |             |
| SAR-08  |      |        |                        |             |             |
| SAR-09  |      |        |                        |             |             |
| ZEN-01  |      |        |                        |             |             |
| ZEN-02  |      |        |                        |             |             |
| ZEN-03  |      |        |                        |             |             |
| ZEN-04  |      |        |                        |             |             |
| ZEN-05  |      |        |                        |             |             |
| ZEN-06  |      |        |                        |             |             |
| MCK-01  |      |        |                        |             |             |
| MCK-02  |      |        |                        |             |             |
| MCK-03  |      |        |                        |             |             |
| MCK-04  |      |        |                        |             |             |
| MCK-05  |      |        |                        |             |             |
| MCK-06  |      |        |                        |             |             |
| MCK-07  |      |        |                        |             |             |
| MCK-08  |      |        |                        |             |             |
| MCK-09  |      |        |                        |             |             |
| MCK-10  |      |        |                        |             |             |
| PRC-01  |      |        |                        |             |             |
| PRC-02  |      |        |                        |             |             |
| PRC-03  |      |        |                        |             |             |
| PRC-04  |      |        |                        |             |             |
| PRC-05  |      |        |                        |             |             |
| PRC-06  |      |        |                        |             |             |
| PRC-07  |      |        |                        |             |             |
| PRC-08  |      |        |                        |             |             |
| PRC-09  |      |        |                        |             |             |
| PRC-10  |      |        |                        |             |             |
| PRC-11  |      |        |                        |             |             |
| RDM-01  |      |        |                        |             |             |
| RDM-02  |      |        |                        |             |             |
| RDM-03  |      |        |                        |             |             |
| RDM-04  |      |        |                        |             |             |
| KMP-01  |      |        |                        |             |             |
| KMP-02  |      |        |                        |             |             |
| KMP-03  |      |        |                        |             |             |
| KMP-04  |      |        |                        |             |             |
| RAD-01  |      |        |                        |             |             |
| RAD-02  |      |        |                        |             |             |
| RAD-03  |      |        |                        |             |             |
| RAD-04  |      |        |                        |             |             |
| SHL-01  |      |        |                        |             |             |
| SHL-02  |      |        |                        |             |             |
| SHL-03  |      |        |                        |             |             |
| SHL-04  |      |        |                        |             |             |
| SHL-05  |      |        |                        |             |             |
| SHL-06  |      |        |                        |             |             |
| SHL-07  |      |        |                        |             |             |
| CBK-01  |      |        |                        |             |             |
| CBK-02  |      |        |                        |             |             |
| CBK-03  |      |        |                        |             |             |
| CBK-04  |      |        |                        |             |             |
| CBK-05  |      |        |                        |             |             |
| CBK-06  |      |        |                        |             |             |
| CBK-07  |      |        |                        |             |             |
| CBK-08  |      |        |                        |             |             |
| CBK-09  |      |        |                        |             |             |
| CBK-10  |      |        |                        |             |             |
| CBK-11  |      |        |                        |             |             |
| CBK-12  |      |        |                        |             |             |
| CBK-13  |      |        |                        |             |             |
| ACC-01  |      |        |                        |             |             |
| ACC-02  |      |        |                        |             |             |
| ACC-03  |      |        |                        |             |             |
| ACC-04  |      |        |                        |             |             |
| ACC-05  |      |        |                        |             |             |
| ACC-06  |      |        |                        |             |             |
| ACC-07  |      |        |                        |             |             |
| ACC-08  |      |        |                        |             |             |
| ACC-09  |      |        |                        |             |             |
| ACC-10  |      |        |                        |             |             |
| ANL-01  |      |        |                        |             |             |
| ANL-02  |      |        |                        |             |             |
| ANL-03  |      |        |                        |             |             |
| ANL-04  |      |        |                        |             |             |
| ANL-05  |      |        |                        |             |             |
| ANL-06  |      |        |                        |             |             |
| NFR-01  |      |        |                        |             |             |
| NFR-02  |      |        |                        |             |             |
| NFR-03  |      |        |                        |             |             |
| NFR-04  |      |        |                        |             |             |

## _**A.2 Test Results**_

| Module                       | Planned | Executed | Passed | Failed | Blocked |
| :--------------------------- | :------ | :------- | :----- | :----- | :------ |
| Module 1 — Authentication    | 26      |          |        |        |         |
| Module 2 — Assessment        | 8       |          |        |        |         |
| Module 3 — Review Modes      | 36      |          |        |        |         |
| Module 4 — Progress Tracking | 19      |          |        |        |         |
| Module 5 — Admin             | 29      |          |        |        |         |
| Cross-cutting                | 4       |          |        |        |         |
| Total                        | 122     |          |        |        |         |

## _**A.3 Incident Report**_

| Field                                        | Entry |
| :------------------------------------------- | :---- |
| Incident \#                                  |       |
| Test case ID                                 |       |
| Date and time found                          |       |
| Reported by                                  |       |
| Build / environment                          |       |
| Fixture used                                 |       |
| Steps to reproduce                           |       |
| Expected result                              |       |
| Actual result                                |       |
| Severity (Critical / Major / Minor)          |       |
| Evidence (screenshot, log, request/response) |       |
| Status (Open / Fixed / Retested / Closed)    |       |
| Assigned to                                  |       |
| Retest date and result                       |       |
