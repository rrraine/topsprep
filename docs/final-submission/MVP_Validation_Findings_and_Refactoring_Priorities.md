### **MVP Validation Findings & Refactoring Priorities Form**

_Updated December 7, 2026 to match the system as currently built (production release v1.3.0 plus the `development` branch). The findings and evidence are unchanged from the validation; each finding now ends with its current status, and the refactoring priorities reflect the work still left._

#### **Section 1 — Project Information**

1. **Team/Group Name:** 2627-sem1-cs441-03
2. **Project/System Title:** Pebble — An AI-Adaptive Web-Based Reviewer for TOPCIT Certification Preparation
3. **Program / Section:** BS Computer Science — CS342 / CS441, Team 03
4. **Team Members:**
   - Lorraine B. Quezada (Team Lead)
   - Venice Jonah Juarez
   - Aaron Dei Jatayna
   - Gianna Katrin Carreon
   - Ivann James M. Paradero
5. **Adviser:** Ms. Catherine Arellano
6. **System URL / MVP Link:** [https://pebble.lorraine.dev/](https://pebble.lorraine.dev/)
7. **Date of MVP Validation:** 14–18 November 2026
8. **Number of respondents/participants:** 14
9. **Types of respondents involved**
   - End User (BSIT/BSCS students preparing for TOPCIT): 14
   - Customer: 0
   - Subject Matter Expert: 0
   - Decision Maker: 0
   - Other: 0

---

#### **Section 2 — MVP Validation Overview**

**1. What was the primary purpose of your MVP validation?**

> The validation tested whether the deployed MVP is usable and useful enough for BSIT/BSCS students to rely on for TOPCIT review, and which parts most limit the project's measurable outcomes: usability (SUS ≥ 70, target 80), per-item AI feedback, realism of coding and diagramming practice, and the personalized roadmap. The findings decide which requirements and design decisions to refactor before full implementation.

**2. What validation framework/model did your team use?**

- Framework/Model:
  - System Usability Scale (SUS), with feature items framed on ISO 9241-11 (usability) and the Technology Acceptance Model (TAM), traced to objectives through GQM
- Key constructs/criteria evaluated:
  - Perceived ease of use and learnability (SUS); perceived usefulness and relevance to TOPCIT preparation; realism of coding, diagramming and Mock Exam tasks; clarity of weak-area guidance; intention to continue using the app
- Why was this framework/model appropriate for your project?
  - SUS is the instrument named in the project's usability objective and non-functional requirement (≥ 70 acceptable, 80 good). TAM fits a voluntary self-study tool whose adoption depends on perceived usefulness. GQM keeps every questionnaire item traceable to a stated objective.

**3. Briefly describe how the validation was conducted.**

- **Who participated:** 14 BSIT/BSCS students who are potential TOPCIT reviewees. 13 confirmed they had used Pebble before answering; R9 said they had not, but their ratings and comments describe specific features, so the response is kept.
- **How they interacted:** Each participant used the live MVP on their own, free to explore any feature. There were no scripted tasks, so some features were not reached by every participant.
- **Activities:** Diagnostic assessment, Study Plan, Zen Mode practice (multiple choice, short answer, coding, diagramming), Mock Exam, Knowledge Map, Study Profile Radar and the benchmark comparison.
- **Data collected:** An online questionnaire with the 10 SUS items, 12 feature-level agreement items (5-point scale plus "Didn't try"), a 1–8 ranking of eight features, and open-ended questions on each feature.

**4. Summary of results**

| Measure                                         | Result                                                                                                                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SUS score                                       | Mean 78.9 (median 82.5, range 55.0–100.0); 10 of 14 at or above 70, 8 of 14 at or above 80                                                                                  |
| Features are relevant to TOPCIT preparation     | Mean 4.64; 14 of 14 agree                                                                                                                                                   |
| Would continue using Pebble                     | Mean 4.69; 13 of 13 who answered agree                                                                                                                                      |
| Knowledge Map / Study Profile Radar helpful     | Both mean 4.64; 11 of 11 who tried agree                                                                                                                                    |
| Mock Exam realistic                             | Mean 4.50; 10 of 10 who tried agree                                                                                                                                         |
| Coding / diagramming practice realistic         | Coding mean 3.82 (8 of 11 agree); diagramming mean 3.88 (6 of 8 agree) — the two lowest items                                                                               |
| Benchmark comparison appreciated                | Mean 4.36; 13 of 14 agree                                                                                                                                                   |
| Feature ranking (1 = would use least, 8 = most) | Mock Exam 6.93, Personalized Study Plan 6.64, Focus Area 6.07, Syllabus Practice 5.93, Benchmark 5.64, Zen Mode 5.64, Study Radar 5.43, Performance Progress Indicator 5.36 |

---

# **Section 3 — MVP Validation Findings**

**Instruction:** Identify the **most significant findings** from your MVP validation. Do not simply list bugs, cosmetic changes, or minor UI/UX comments. Focus on findings that have implications for the system's ability to achieve its **SMART objectives and measurable outcomes**.

### **Finding #1**

**1. What did you learn from the stakeholders?**

Students saw the AI checker reported as unavailable at times, and the AI usage meter (30/30) did not go down after answering in Zen Mode. Students could not tell whether the AI was down, out of quota, or rejecting their input.

**2. What evidence supports this finding?**

R4 reported the AI checker as sometimes unavailable in three separate answers and named AI integration the feature most needing improvement. R5 saw the meter stay at 30/30 after Zen Mode answers, named usage tracking the feature most needing improvement, and mistook a "Too small input" note for the AI being down. 2 of 14 respondents (R4, R5) described AI availability or usage problems.

**3. Which stakeholder/user type provided this feedback?**

- End User

**4. Which SMART objective or measurable outcome is affected?**

Specific Objective 16 (per-item AI explanation in Study Area and Zen Mode, AI report in Mock Exam) and the reliability requirement that the pilot stays within the AI service's limits.

**5. What measurable outcome could potentially be improved?**

- Reliability
- User satisfaction

**6. Explain how the finding affects the achievement of the objective.**

The AI explanation is what turns a right-or-wrong result into guidance. When it fails without a clear reason, students lose the feedback Objective 16 promises. A meter that seems not to follow real use also makes the usage cap hard for students to trust.

**7. Current status (December 7, 2026)**

Mostly addressed. Since November 23, every AI call already goes through the AI Gateway, with Groq as the first-choice AI and Gemini as automatic backup, retries with growing waits and one shared limit on AI calls; "AI unavailable" now appears only when both providers are out. A code review confirmed the meter behaves as designed: it counts each answer the AI grades. Multiple-choice answers are graded without AI, and answers stopped by the minimum-length check are never sent to the AI, so neither lowers the meter, which explains what R5 saw. Diagram and code answers were not being counted and are now (November 23). Reveal and the review pages show the model answer for every part, so feedback is still available when the AI explanation is not.

---

### **Finding #2**

**1. What did you learn from the stakeholders?**

For short-answer, calculation and diagram-text items, students are not told the expected format, minimum and maximum length, whether working must be shown, or how answers are scored. The "Too small input" message gives no limits and is easy to miss.

**2. What evidence supports this finding?**

R1: Zen Mode calculation items keep showing "Too small input" with no minimum or maximum, and the item does not say whether a word, a number or a full solution is expected. R5: the note is barely noticeable, and diagram text boxes neither wrap text nor show a character limit. R11: instructions are unclear, solutions are not stated to be required, and short-answer scoring criteria are unclear. 3 of 14 respondents (21%).

**3. Which stakeholder/user type provided this feedback?**

- End User

**4. Which SMART objective or measurable outcome is affected?**

- Specific Objective 16 (mixed item types with immediate feedback),
- Specific Objective 2 (mastery estimated from response history) and;
- Specific Objective 11 (SUS ≥ 70, target 80).

**5. What measurable outcome could potentially be improved?**

- Accuracy
- Usability

**6. Explain how the finding affects the achievement of the objective.**

When the requirements for an answer are hidden, a rejected or marked-wrong answer reflects the instructions, not the student's knowledge. Those results feed the mastery estimate that drives the Roadmap and Zen Mode's adaptive mix, so unclear items weaken personalization and slow practice.

**7. Current status (December 7, 2026)**

Open. A code review found the cause of R1's report: a Description or Critical Thinking answer needs at least 5 words and 10 characters before it is graded, and the "Too small input" label does not say so, so a one-number answer to a calculation item is always stopped. The diagram-text part of R5's report is covered (see Finding #3), because diagram questions now open draw.io, which wraps text.

---

### **Finding #3**

**1. What did you learn from the stakeholders?**

Coding and diagramming practice scored lowest on realism, was the least-reached feature, and its tools lacked interactions students expect from familiar tools.

**2. What evidence supports this finding?**

- Coding realism: mean 3.82, 8 of 11 agree, the lowest of the 12 feature items.
- Diagramming realism: mean 3.88, 6 of 8 agree. 6 of 14 (43%) did not try diagramming and 3 of 14 (21%) did not try coding.
  - R5: double-click should edit component names and text boxes.
  - R3: the Draw tool needs Ctrl+Z, a whole-stroke eraser, a cleared canvas when switching questions, and drawings restored when returning or toggling Draw.
  - R7 expected diagrams to be verified rather than answered in text, then added that they may simply not have seen it.
  - R12 had not yet seen a diagram question.
  - R11: one diagram item showed the wrong diagram.

**3. Which stakeholder/user type provided this feedback?**

- End User

**4. Which SMART objective or measurable outcome is affected?**

- Specific Objective 9 (coding through the sandboxed code engine),
- Specific Objective 10 (diagramming through the embedded diagram editor) and;
- Specific Objective 16 (Mock Exam with real coding and diagramming tasks).

**5. What measurable outcome could potentially be improved?**

- Effectiveness
- User satisfaction

**6. Explain how the finding affects the achievement of the objective.**

Performance-based tasks carry the largest share of TOPCIT exam weight, and a free environment to practise them is the project's main differentiator. If the tools feel unlike familiar ones, or students never reach these items, that value is not delivered and its realism is still unproven.

**7. Current status (December 7, 2026)**

Mostly addressed. During validation, diagrams were drawn in Pebble's own simple diagram tool. Since November 23, diagram questions open a real draw.io canvas, which already supports double-click to edit labels, undo and redo, and wrapped text (R5). Each diagram type gets its own shape list (November 24 – December 3). Diagram answers are graded against a model diagram, as R7 expected. 59 new diagram questions (December 1) and 51 older "draw the diagram" parts that now open the editor (December 3) make diagram items much easier to meet (R12). The Practical Playground on the Review page gives coding and diagramming their own entry point. Admins can check how every question looks before it is published with the Content Bank Preview (R11; on the development site). Still open: undo and a whole-stroke eraser in the freehand Draw tool, and keeping each question's drawing (R3).

---

### **Finding #4**

**1. What did you learn from the stakeholders?**

Students strongly appreciate comparing their performance with the averages of their school, region and all test-takers, while the Project Proposal and SRS define progress feedback as strictly self-referential, with no peer comparison.

**2. What evidence supports this finding?**

- 13 of 14 agree they appreciate the benchmark comparison (mean 4.36).
- Benchmark ranked 5.64 of 8, above Study Radar (5.43) and Performance Progress Indicator (5.36).
- R3 also asked for a live count of students studying, to create healthy peer pressure.
- Limit: the item is worded positively and does not test the effect on low-confidence students.

**3. Which stakeholder/user type provided this feedback?**

- End User

**4. Which SMART objective or measurable outcome is affected?**

- Specific Objective 5 (Study Profile Radar with no peer, cohort or leaderboard comparison) and;
- Specific Objective 13 (self-efficacy shift).

**5. What measurable outcome could potentially be improved?**

- Effectiveness
- User satisfaction

**6. Explain how the finding affects the achievement of the objective.**

The shipped feature set and the written requirement disagree. Until the documents say which one stands, the pilot's self-efficacy results cannot be attributed to a clearly defined feedback design. Student preference alone does not show benefit, and the literature the project cites warns that comparison can harm low-goal-orientation students.

**7. Current status (December 7, 2026)**

Mostly a documentation gap. The team's decision log already records the Benchmark tab as an approved exception (October 30, November 2 and November 5, 2026). It shows group totals only: percentile, score distribution and mean score for all users, the student's region and the student's school. It never shows another student's name or score, and small groups show no numbers. The Study Profile Radar stays self-referential. The SRS (§3.5) now records the proposed change; the Project Proposal's Specific Objective 5 has not been reworded yet. A live count of other students (R3) will not be added.

# **Section 4 — Potential Refactoring Priorities**

### **Refactoring Priority #1**

| Question                                 | Response                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Validation Finding                    | Finding #1                                                                                                                                                                                                                                                                                                                                                |
| 2. What needs to be improved or changed? | Make the AI's state clear to the student: label what the usage meter counts, and show a short status (available, limit reached with reset time, or temporarily unavailable). The underlying gateway work is done.                                                                                                                                         |
| 3. Type of refactoring                   | Usability; Non-functional requirement (reliability)                                                                                                                                                                                                                                                                                                       |
| 4. Current MVP approach                  | All AI calls go through the AI Gateway: Groq first, Gemini as automatic backup, retries with growing waits and one shared limit on AI calls. The meter counts every answer the AI grades, including diagram and code answers. "AI unavailable" shows only when both providers are out, and Reveal shows the model answer when there is no AI explanation. |
| 5. Proposed refactored approach          | Add one line under the meter ("Counts answers checked by AI; multiple-choice answers don't use it") and a status chip read from the gateway, with the reset time when the limit is reached.                                                                                                                                                               |
| 6. Why is this change necessary?         | Finding #1 showed students misread normal behaviour as a fault. The fix is now about explaining the system, not rebuilding it.                                                                                                                                                                                                                            |
| 7. Expected improvement                  | User satisfaction and trust in AI feedback.                                                                                                                                                                                                                                                                                                               |
| 8. How it will be measured               | Gateway success rate of AI requests (target 99% or higher, excluding quota stops); reports of unexplained AI unavailability or a "stuck" meter in the next validation round (target 0).                                                                                                                                                                   |
| 9. Priority                              | 🟢 Low — the core of this refactoring is already built (November 23, 2026); what remains is labelling.                                                                                                                                                                                                                                                    |

### **Refactoring Priority #2**

| Question                                 | Response                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Validation Finding                    | Finding #2                                                                                                                                                                                                                                                                                                                                                    |
| 2. What needs to be improved or changed? | Each short-answer, calculation and written-answer item should tell the student the expected form of answer, the minimum length, whether working is required, and how it is scored. Validation messages should name the exact limit.                                                                                                                           |
| 3. Type of refactoring                   | Data/input/output; Usability; Functional requirement (item metadata)                                                                                                                                                                                                                                                                                          |
| 4. Current MVP approach                  | A Description or Critical Thinking answer needs at least 5 words and 10 characters before it is graded. The only message is a small "Too small input" label inside the box, which does not state the rule, so a one-number answer to a calculation item is always stopped. Scoring criteria are not shown before answering.                                   |
| 5. Proposed refactored approach          | Change the message to name the rule ("Write at least 5 words") and show it beside the box with a warning icon and a live word counter. Add an answer-format line and a one-line scoring summary to these items in the Content Bank, required by the Admin authoring form and the Review queue checklist. Let calculation items accept a short numeric answer. |
| 6. Why is this change necessary?         | Finding #2 shows a wrong or rejected answer often reflects hidden requirements, which distorts the mastery estimate behind Specific Objectives 2 and 16. It is the only finding with no work done yet.                                                                                                                                                        |
| 7. Expected improvement                  | Accuracy of results and usability of written-answer practice.                                                                                                                                                                                                                                                                                                 |
| 8. How it will be measured               | Share of published written-answer items with an answer format and scoring summary (target 100%); rate of submissions stopped by the minimum-length check (should fall); reports of unclear answer instructions in the next validation round (target 0).                                                                                                       |
| 9. Priority                              | 🟠 Medium — the one refactoring not yet started; small in effort but it affects the accuracy of the mastery estimate.                                                                                                                                                                                                                                         |

### **Refactoring Priority #3**

| Question                                 | Response                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Validation Finding                    | Finding #3                                                                                                                                                                                                                                                                                                                                                                                               |
| 2. What needs to be improved or changed? | Finish the freehand Draw tool: undo, a whole-stroke eraser, and keeping each question's drawing when the student moves away and back.                                                                                                                                                                                                                                                                    |
| 3. Type of refactoring                   | Usability                                                                                                                                                                                                                                                                                                                                                                                                |
| 4. Current MVP approach                  | Diagram questions open a real draw.io canvas (double-click editing, undo, wrapped text) with a shape list for each diagram type, and are graded against a model diagram. The Practical Playground gives coding and diagramming their own entry point, and the bank gained 59 diagram questions plus 51 older diagram parts that now open the editor. Admins can preview each question before publishing. |
| 5. Proposed refactored approach          | Add Ctrl+Z undo and a whole-stroke eraser to the Draw tool, and store each question's drawing so it returns when the student comes back to the question or toggles Draw.                                                                                                                                                                                                                                 |
| 6. Why is this change necessary?         | R3's requests are the part of Finding #3 still open. The rest is covered by the draw.io editor, the larger question bank and the Practical Playground.                                                                                                                                                                                                                                                   |
| 7. Expected improvement                  | Perceived realism and reach of practical tasks.                                                                                                                                                                                                                                                                                                                                                          |
| 8. How it will be measured               | Realism ratings in the next round (target mean 4.2 or higher, from 3.82 for coding and 3.88 for diagramming); share of testers who try at least one coding and one diagramming item (target 90% or higher, from 79% and 57%); reports of wrong diagrams (target 0).                                                                                                                                      |
| 9. Priority                              | 🟢 Low — most of this refactoring was built between November 23 and December 4, 2026; what remains is limited to the Draw tool.                                                                                                                                                                                                                                                                          |

### **Refactoring Priority #4**

| Question                                 | Response                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Validation Finding                    | Finding #4                                                                                                                                                                                                                                                                                                   |
| 2. What needs to be improved or changed? | Bring the documents in line with the built system: Benchmark is an approved, aggregate-only view beside the self-referential Study Profile Radar, with no rankings, leaderboards, names or live peer counts.                                                                                                 |
| 3. Type of refactoring                   | Other: requirements documentation                                                                                                                                                                                                                                                                            |
| 4. Current MVP approach                  | The Radar compares a student only with their own history. The Benchmark tab shows percentile, score distribution and mean score for all users, region and school; small groups show no numbers. The team's decision log records it as an approved exception, and the SRS (§3.5) records the proposed change. |
| 5. Proposed refactored approach          | Reword Specific Objective 5 and the hypothesis for Research Question 4 in the Project Proposal to name Benchmark as an aggregate-only, optional view. Log Benchmark views so the pilot can report self-efficacy separately for students who use it.                                                          |
| 6. Why is this change necessary?         | Finding #4 shows the documents and the system disagree. The pilot's self-efficacy findings are only interpretable if the feedback design is written down.                                                                                                                                                    |
| 7. Expected improvement                  | Consistency between requirements and system, and a testable self-efficacy comparison (Specific Objective 13).                                                                                                                                                                                                |
| 8. How it will be measured               | Proposal and SRS match the built Benchmark view; pilot self-efficacy change reported separately for students who view Benchmark and those who do not.                                                                                                                                                        |
| 9. Priority                              | 🟢 Low — the feature is built and its design decision is recorded; what remains is rewording one objective and adding view logging.                                                                                                                                                                          |

# **Section 5 — Refactoring Summary Matrix**

| #   | Validation Finding                                                                        | Evidence                                                                                  | SMART Objective / Outcome Affected                              | Proposed Refactoring                                                    | Expected Improvement                                     | Priority |
| --- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- | -------- |
| 1   | AI feedback is intermittently unavailable and its usage meter does not track Zen Mode use | R4 (three answers), R5 (meter stayed 30/30 after Zen Mode answers)                        | Specific Objective 16; reliability                              | Label the usage meter and show an AI status (gateway already built)     | User satisfaction; reliability                           | Low      |
| 2   | Students cannot tell what a valid answer looks like for constructed-response items        | R1, R5, R11 (3 of 14)                                                                     | Specific Objectives 2, 11, 16; accuracy, usability              | Answer format and scoring summary per item; messages that name the rule | Accuracy; usability                                      | Medium   |
| 3   | Coding and diagramming practice is the least validated part                               | Coding mean 3.82, diagramming 3.88; 6 of 14 never tried diagramming; R3, R5, R7, R11, R12 | Specific Objectives 9, 10, 16; effectiveness, user satisfaction | Undo, whole-stroke eraser and saved drawings in the Draw tool           | Realism ratings and reach of practical tasks             | Low      |
| 4   | Students value benchmark comparison that the requirements exclude                         | 13 of 14 agree (mean 4.36); R3                                                            | Specific Objectives 5, 13; user satisfaction                    | Reword Specific Objective 5; log Benchmark views                        | Requirements consistency; testable self-efficacy results | Low      |

**Implementation status (December 7, 2026)**

| #   | Built since validation                                                                                                                                        | Still to do                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1   | Groq with Gemini backup, retries and shared AI limits; diagram and code answers counted in the meter; clearer ungraded-answer messages (November 23)          | Meter label and AI status chip                         |
| 2   | —                                                                                                                                                             | Everything in Priority #2                              |
| 3   | draw.io editor with per-type shape lists, model-diagram grading, Practical Playground, 59 + 51 diagram items, Content Bank Preview (November 23 – December 4) | Draw tool undo, whole-stroke eraser and saved drawings |
| 4   | Decision logged; SRS §3.5 updated (December 7)                                                                                                                | Reword Specific Objective 5; log Benchmark views       |

---

# **Section 6 — Items That Are NOT Refactoring Priorities**

To prevent teams from interpreting every piece of feedback as a refactoring requirement, include this section.

### **Did your validation identify any of the following?**

| Item                                                         | Identified? | What respondents reported                                                                                                                                                                                                                                                                                                                                                                                                  | Action and current status                                                                                                                                                                                                                                                |
| ------------------------------------------------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bugs/errors                                                  | Yes         | R6 and R12: logging in again repeats the exam-date question, the onboarding questions and the feature walkthrough. R11: one diagram item showed the wrong diagram. R5: long text runs past the edge of a diagram text box.                                                                                                                                                                                                 | **Fixed:** returning Google sign-ins go straight to the dashboard (v1.2.2); diagram answers use draw.io, which wraps text. The walkthrough is remembered per device, so it plays once more on a new browser. The wrong diagram is checked with the Content Bank Preview. |
| Minor UI/UX issues                                           | Yes         | R1: pointer cursor on clickable elements, and drag-and-drop for fill-in-the-blank. R2: logo should link to the dashboard. R3: an "X" to eliminate multiple-choice options. R5: circled letters may render badly on low-resolution lab monitors. R6: too much scrolling and empty space on short questions. R9: arrow keys for flashcards. R11: dark mode and small text. R7: drag-and-drop cards for "the candidate part". | Improve as appropriate. **Already built:** dark mode (switch on the sign-in screen and in Settings); the "candidate" words in Example blocks now show as chips (v1.3.0).                                                                                                 |
| Missing original requirement                                 | Yes         | R5: the mobile view is barely usable and should be an installable app, and Zen Mode sessions need pause and resume (Specific Objective 8). R9: Reveal Answer should link to the related topic (Specific Objective 16: reference lesson, which may stay a link-out until syllabus rights are verified).                                                                                                                     | Implement/complete. The Student app already has a web app manifest and can be installed; the mobile layout and Zen Mode pause/resume are still to do.                                                                                                                    |
| Missing essential functional requirement                     | No          | R9 asked for a topic-based strengths and weaknesses tracker. The Knowledge Map and per-topic mastery indicators already provide this, and R9 marked the Knowledge Map "Didn't try", so this points to discoverability.                                                                                                                                                                                                     | Assess and incorporate if justified                                                                                                                                                                                                                                      |
| Missing non-functional requirement                           | Yes         | R5 and R9: keyboard shortcuts for Zen Mode sessions of up to 101 questions, with a hint overlay and shortcuts disabled while typing. R5: legibility on low-quality displays.                                                                                                                                                                                                                                               | Assess and incorporate if justified                                                                                                                                                                                                                                      |
| New feature unrelated to SMART objectives                    | Yes         | R3: a live count of students studying, which also conflicts with the self-referential design. R2: customizable Study Plan session length. R14: syntax highlighting in the compiler.                                                                                                                                                                                                                                        | Generally do not prioritize                                                                                                                                                                                                                                              |
| Improvement to measurable outcome                            | Yes         | Findings #1 to #4                                                                                                                                                                                                                                                                                                                                                                                                          | Potential refactoring priority (Section 4)                                                                                                                                                                                                                               |
| Change in system approach/design                             | Yes         | Finding #1 (AI Gateway) and Finding #4 (benchmark comparison)                                                                                                                                                                                                                                                                                                                                                              | Potential refactoring priority (Section 4)                                                                                                                                                                                                                               |
| Improvement in accuracy/efficiency/effectiveness/performance | Yes         | Finding #2 (accuracy) and Finding #3 (effectiveness)                                                                                                                                                                                                                                                                                                                                                                       | Potential refactoring priority (Section 4)                                                                                                                                                                                                                               |

### **Important Question**

**If your team identified NO significant requirements or design improvements, explain why.**

The team did identify significant requirement and design improvements (Findings #1 to #4), so no justification for an unchanged design is needed.

# **Section 7 — Final Team Reflection**

**1. What is the single most important thing your team learned from the MVP validation?**

Students find Pebble usable and useful: the mean SUS is 78.9, all 14 say its features are relevant to TOPCIT preparation, and all 13 who answered would keep using it. The weak points sat in what makes Pebble different from a quiz site, namely dependable AI feedback and realistic coding and diagramming practice, and in answer instructions students could not see. Since validation, the team has built most of the AI and practical-task work.

**2. What is the most important change your team should make based on this learning?**

Make every written-answer item state what a valid answer looks like, and make the validation message name the rule, so that a stopped or wrong answer reflects knowledge, not hidden instructions. This is the one refactoring not yet started.

**3. How will this change help your project achieve its SMART objectives more effectively?**

A stated answer format keeps the mastery estimate in Specific Objective 2 based on knowledge, makes the immediate feedback in Specific Objective 16 easier to act on, and removes a source of confusion that holds back the SUS score (Specific Objective 11), which at 78.9 just misses the target of 80. The AI Gateway work and the draw.io editor, already built, cover Specific Objectives 9, 10 and 16.

**4. What requirements and/or design documents will need to be updated as a result?**

| Document | Update                                                                                                                                                                                                                      |
| :------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   SRS    | **Done (December 7, 2026):** §3.5 adds the AI availability and usage requirement, the answer format and scoring fields, the practical-task tool requirements, and the Benchmark reconciliation.                             |
|   SDD    | **Done (December 7, 2026):** new "Design changes from MVP validation" section covering the AI Gateway, the item answer contract, practical-task tools and Benchmark.                                                        |
|   SPMP   | **Done (December 7, 2026):** the validation matrix added to the verification and validation plan, AI availability added as a risk, and a second validation round with subject matter experts and decision makers scheduled. |
|  Other   | Project Proposal: reword Specific Objective 5 and the hypothesis for Research Question 4 to name Benchmark as an aggregate-only, optional view.                                                                             |

---

## **Final Declaration**

> **We certify that the findings and proposed refactoring priorities submitted in this form are based on actual MVP validation feedback gathered from our identified stakeholders/users. We understand that the proposed refactoring must be justified in relation to our project's SMART objectives and measurable outcomes.**

**Team Lead:** Lorraine Quezada
**Date:** December 7, 2026
