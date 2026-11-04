# Pebble: screen specifications (all screens)

This is the "what" for every screen. `BUILD_INSTRUCTIONS.md` is the "how" (build order and checks). Visual tokens and shared components are defined in `docs/UI Design Standards.md`, referred to below as **Std §x**. Screenshots are in `screenshots/`. To check exact behaviour, open `Pebble v4.dc.html` in a browser with `support.js` beside it.

**Fidelity:** high. Colors, type, spacing, radii and copy are final. Sample data (scores, dates, names) is placeholder.

## Screen index

| #   | Screen                                                                           | Route (suggested)      | Screenshot |
| --- | -------------------------------------------------------------------------------- | ---------------------- | ---------- |
| S1  | Log in / Register                                                                | `/login`, `/register`  | 01, 02     |
| S2  | Onboarding (4 steps)                                                             | `/onboarding`          | 03–06      |
| S3  | Suggested roadmap                                                                | `/onboarding/roadmap`  | 07         |
| G   | App shell: sidebar, top bar, notifications, profile menu, guided tour, toasts    | —                      | 08, 25–27  |
| S4  | Dashboard                                                                        | `/`                    | 08, 28     |
| S5  | Study plan                                                                       | `/plan`                | 09, 10     |
| S6  | Review (practice hub)                                                            | `/review`              | 11         |
| S7  | Test interface, Zen Mode                                                         | `/session/zen`         | 14, 29     |
| S7b | Test interface, Diagnostic (pre-assessment)                                      | `/session/diagnostic`  | 12, 13     |
| S8  | Test interface, Mock Exam                                                        | `/session/mock`        | 15, 16     |
| S9  | Session results                                                                  | `/session/:id/results` | 17, 36–39  |
| S10 | Read-only question view                                                          | `/session/:id/q/:n`    | 40         |
| S11 | Library                                                                          | `/library`             | 30–32      |
| S12 | Practice setup                                                                   | `/library/practice`    | 33–35      |
| S13 | Progress                                                                         | `/progress`            | 18, 19     |
| S14 | Account: Profile, Study Goal, Settings, Privacy, and the Report a problem dialog | `/account/:tab`        | 20–24      |

Not to build: the old **Browse** screen and the old **past-session** page (`isSession`) are still in the prototype but are replaced by S11 and S9. The legacy `isPractice` quiz block is dead code.

---

## Global rules (apply to every screen)

- **Tokens only:** use `--pb-*` tokens (Std §2). Never use `#FFFFFF`. Ink is `#353535`, with hover `#474747`.
- **Dark mode:** set `data-theme="dark"` on the root element. Every screen must work in both themes. Night mode is toggled from the profile menu, Settings, or the sun/moon button on Log in.
- **Clickable cards:** on hover the border goes to ink and the background deepens one step, with a 0.2s transition (CLAUDE.md, Std §6.3).
- **One primary action per screen** (ink fill), as specified in Std §6.8.
- **Hit targets:** at least 44px (Std §9). Visible focus rings. Respect `prefers-reduced-motion`.
- **Scrollbar:** reserve its space with `scrollbar-gutter: stable` so pages don't shift when you switch between them.
- **Fonts:** Inter 400/500/600/700, with system-ui as fallback. The "pebble" wordmark uses Sour Gummy (`assets/fonts`).
- **Question types and points:** Multiple choice 5, Short answer 10, Descriptive 30, Performance 40.
  - ⚠ Test screens still label the last type "Critical thinking". Use **Performance** everywhere.
- **Hierarchy and numbering** (Std §6A): Domain M1–M4 → Section `1.1` → Subtopic `1.1.1` → Question `1.1.1-03`.
  - M1 Software Development
  - M2 Data Management
  - M3 Systems Architecture & Information Security (shown short as "Systems & Security")
  - M4 IT Business

---

## S1 — Log in / Register

**Layout:** the viewport is split into two columns, `repeat(auto-fit, minmax(min(100%,440px),1fr))` with gap and padding of 24px. The columns stack on narrow screens.

- **Left: the form**, centered, max width 380px (Std §4.3 `container-auth`).
  - A 44px sun/moon theme toggle is pinned to the top-left at 40px.
  - Above the form: the logo and the "pebble" wordmark.
- **Right: the brand panel** (green surface, radius 28px).
  - H2: "Your TOPCIT reviewer, built around your weak spots"
  - Subtitle: "Find your weak spots. Study what matters. Beat your score."
  - The `studying-bro.svg` illustration (a dark-mode variant is in assets).
  - Three expandable feature cards (`aria-expanded`). Only one is open at a time.
    - Diagnostic Assessment
    - Personalized Roadmap
    - Adaptive Review

**Log in**

- H1 "Welcome back!" and the line "Find your weak spots, study what matters, and beat your own TOPCIT score with **Pebble**."
- **Fields** (Std §6.2):
  - Email: placeholder `minji@example.com`.
  - Password: placeholder `Your password`, with a 30px show/hide eye button inset 9px from the right edge.
- "Forgot password?" link, aligned right.
- **Buttons:**
  - Ink, full width: "Log in". While busy it reads "Logging in…", shows a spinner and sets `aria-busy`.
  - A divider reading "or".
  - Outlined: "Continue with Google". While busy it reads "Connecting…".
- Footer line: "Not a member? **Register now**".
- **Validation:**
  - Errors show when a field loses focus or after a submit attempt.
  - An invalid field gets a `red-600` border, `aria-invalid`, and a 12px error line underneath.
  - Enter submits the form.

**Register**

- H1 "Create your **account**", with "account" in green.
- Subtitle: "Join Pebble and get a study plan built around your weak spots. Free to start."
- **Fields:**
  - First name and Last name, side by side.
  - Email.
  - Password, with the eye button.
  - Confirm password.
  - A live hint under the password: "8+ characters", then "N more characters", then "✓ 8+ characters".
- **Button:** "Create account". While busy it reads "Creating account…".
- **Error messages:**
  - "Enter your first and last name."
  - "Enter a valid email address."
  - "Password must be 8+ characters."
  - "Passwords don't match."
- Below the button: legal line linking to Terms and Privacy Policy, then "Already a member? **Log in**".
- **Success:** both login and register go to S2 (in production, existing users go to S4).

## S2 — Onboarding

**Layout:** full page on `surface`, content column max width about 640px.

- **Header:** a "← Back" text button on the left (hidden on step 1) and "Step N of 3" on the right.
- **Progress:** three bars under the header, ink when done or current and `border` otherwise.
- **Titles:** H1 with one highlighted word (green), plus a muted subtitle.
- **Footer:** an ink "Continue" button, disabled (`surface-3` background, muted text) until the step has a valid choice.

**Step 1 — "When are you taking **TOPCIT**?"** Subtitle: "We'll pace your study plan to fit the time you have."

- Radio cards, one per exam round:
  - Each card: a date tile (month and day), the title (e.g. "Nov 22, 2026"), and a description ("25th Regular Evaluation").
  - A status chip on the right: "Registration Open" (green) or "Upcoming" (neutral).
  - The options are Rounds 25–28, plus "Undecided".
- Selected card: green-50 background with an ink border. The other cards follow the clickable-card hover rule.

**Step 2 — "What **level** are you aiming for?"** Subtitle: "You can change this any time."

- Five radio cards, highest level first. Each card has an "LVL n" tile, the name, a description, and a radio circle.

| Level | Name              | Score range |
| ----- | ----------------- | ----------- |
| 5     | Expert            | 850–1000    |
| 4     | Proficient        | 650–849     |
| 3     | Competent         | 400–649     |
| 2     | Advanced Beginner | 150–399     |
| 1     | Novice            | 1–149       |

- Level 3 carries a "Common goal" chip.

**Step 3 — "Let's find your **weak areas**"** Subtitle: "A quick diagnostic tells Pebble exactly where to focus first."

- **Recommended card** (green):
  - Icon, the title "Take a Diagnostic Assessment", and a "Recommended" chip.
  - A "20 questions" line, followed by: "Questions covering all four TOPCIT domains. Your results build your first study plan."
- **Buttons:**
  - Ink "Start assessment", which goes to S7b.
  - Text link "I'll choose my own plan instead", which goes to step 4.

**Step 4 — "What would you like to **focus** on?"** Subtitle: "Pick one or more areas to prioritize."

- **Choices:** multi-select cards, one per domain (M1–M4). Each card shows the code, name, topic chips (e.g. Programming · Algorithms · Software engineering · Testing) and a check mark.
- **Counter:** "N selected", or "Pick at least one" when nothing is selected.
- **Button:** "Continue" goes to S3, with the roadmap built from the chosen areas.

## S3 — Suggested roadmap

**Layout:** full page with the logo and wordmark at the top. Content column about 720px.

- **Heading:** H1 "Your suggested **roadmap**".
- **Subtitle:**
  - After the diagnostic: "Built from your diagnostic results. It adjusts as you study."
  - After step 4: "Built from the areas you chose."
- **Readiness card** (green):
  - Ring showing "50% ready".
  - The goal chip, e.g. "Level 3 · Competent".
  - H3 "Overall readiness", followed by the note: "You have a solid base. Closing the gaps in your priority areas first is the fastest way to reach your goal."
- **Focus areas card:**
  - "Readiness across the four TOPCIT domains."
  - One row per domain with code, name, a mastery bar (`red-300` under 50%, `green-500` otherwise), the %, and a "Priority" chip on priority areas.
- **Study sequence card:**
  - "Suggested lessons, in the order Pebble will plan them."
  - A numbered list. Each item shows the topic and its domain. The first item has an ink number tile and a "Start here" chip.
- **Button:** ink "Go to dashboard".

---

## G — App shell (every in-app screen except S7–S10)

**Sidebar** (sticky, full height, 1px `divider` right border)

- **Width:** 236px expanded, 84px collapsed. The width animates over 0.2s.
- **Logo:** the logo and wordmark sit in a row when expanded and stack vertically when collapsed.
- **Nav items:**
  - Dashboard · Study plan · Library · Review · Progress, then a separator, then Settings.
  - Each item is an icon plus a label (labels are hidden when collapsed).
  - Active item: `green-100` fill and 700 weight.
- **Collapse toggle:** pinned to the bottom, so the nav icons don't move when the sidebar collapses. Clicking empty sidebar space also toggles it.
- **Guided tour button:** a "?" button near the toggle. It appears only on screens that have a tour.

**Top bar** (top-right of the content, about 212px reserved, which is why page headers have `padding-right: 212px`)

- **Notification bell:** 44px button with a red unread badge "3".
  - It opens a popover (Std §6.6) titled "Notifications", with "Mark all as read" and a list of items (title and time).
  - Empty state: "You're all caught up" with "We'll let you know when there's something new."
- **Avatar button "MK"**, which opens the **profile menu**. There's no chevron on the avatar.
  - Header: the name and email block (Minji Kim · minji.kim@gmail.com). It's **not clickable**.
  - Items: Profile · Study Goal · Settings · Privacy, each with an icon and a chevron. They open S14 on that tab.
  - **Night mode:** a row with a moon icon and a switch, placed below Privacy.
  - A divider, then a **Log out** row in red.
- **Closing:** the popovers close on an outside click or Esc.

**Guided tour**

- **Behaviour:**
  - A spotlight cutout over the target element, plus a card (max width 320px).
  - The card shows the step count, title, body, progress dots, a "Back" button and an ink "Next" / "Done" button, plus a close (×) button.
  - Arrow keys and Esc work. The card repositions to stay on screen.
- **Steps per screen.** Copy is in the prototype's `TOURS` constant.
  - Dashboard: countdown · Up next · Weak areas · Your week.
  - Plan: week picker · day sessions · weekly focus.
  - Library: search · type filter · domains · syllabus.
  - Review: Zen · Mock · Recent sessions.
  - Progress: score · trend · and the rest of the screen.

**Toasts:** bottom center, a green check or red "!" icon, the message, and auto-dismiss (Std §6.7).

## S4 — Dashboard

- **Header:** H1 "Good morning, Minji", with "Here's where you stand and what to focus on studying today." underneath.
- **Row 1:**
  - **TOPCIT countdown card:** "Sat, Nov 22", the large number **33** with "days to go", and an animated hourglass illustration.
  - **Up next hero card** (green, contains the `welcome.svg` illustration):
    - Label "Up next", title "Normalization: 2NF → 3NF", and a one-line reason.
    - Ink "Start session" button and outlined "View plan" button.
    - **New user:** the label is "Start here", the title "Take the diagnostic", and the button "Start diagnostic". The "View plan" button is hidden.
- **Row 2:**
  - **Weak areas / Study radar card** with file tabs (Std §6.9):
    - **Weak areas:** "Sections you should focus on to improve your performance." Domains are sorted weakest first, each with name, bar, %, the change, and a "Focus" chip when below the weak threshold of 55%.
    - **Study radar:** a four-axis radar chart (M1–M4) comparing your recent attempt with your last attempt. Below it, a selectable domain list. Selecting a domain shows a callout "N% from N%".
  - **Your week / Month / Goal card** with file tabs (Week · Month · Goal):
    - **Week:** "Oct 19–25", "x / y lessons done today" (with a green check once everything is done), and seven day bars that fill as lessons are finished. Caption: "Each bar fills as you finish today's lessons."
    - **Month:** the streak with a fire icon (Std §6.15), "day streak", a month heatmap with previous/next arrows (limited to the last 2 months), weekday headers, focusable cells, the selected-day text, and a "0%–100%" legend.
    - **Goal:** heading "Your goal". Current estimated score (612, 34px/700) with "now · target 700" and a green "+42 points" on the right; a 10px progress bar (87.4% fill, `green-500` on `surface-3`) with "Current standing" and "88 points to target" below it. Divider, then **Weekly commitment** ("3 h 20 m / 5 h" and an 8px bar at 66.7%). Divider, then **Score change** ("+42 points since Oct 1"). Values are sample data: bind to the user's target score, weekly-hours goal and score history.
- **New user:** each card shows a dashed empty state (Std §5.1) with one CTA.
  - Weak areas: "No weak areas yet", with the button "Start diagnostic".
  - Week: "No study time yet".

## S5 — Study plan

- **Header:** H1 "Study plan", with "Suggested lessons for you, built from your performance." underneath.
- **Week picker:**
  - A pill button showing the current week, e.g. "This week · Oct 19–25". It opens the **calendar popover**:
    - Month grid with previous/next arrows and weekday headers.
    - A legend: Today · Selected · Exam · Sessions · All done.
    - "Go to today" and "Close" buttons.
    - The popover stays open after picking a date.
  - When you're not on the current week, a "Go to today" link appears.
  - Previous/next week arrows sit either side of seven day tiles. Each tile shows the weekday, the date and a done mark. The selected tile is ink.
- **Day panel:**
  - Title "Today, Oct 20" (or the selected date).
  - A list of session rows (Std §6.12): domain name, lesson title, "Why: …" line, a "Completed" chip when done, and a play button.
    - The whole row is clickable and starts that lesson.
    - Lessons are marked done only by finishing their session, never by hand.
  - Empty day: a title plus a subtitle.
- **This week's focus card:** "Weighted to your weak areas". A stacked bar of time per domain plus a legend list. Selecting a domain (in the bar or the list) highlights it.

## S6 — Review (practice hub)

- **Header:** H1 "Review", with "Pick how you want to study today." underneath.
- **Two mode cards** (clickable cards, side by side, wrapping on narrow screens):
  - **Zen Mode**
    - Eyebrow "No clock · no pressure".
    - Body: "Untimed questions from your weak areas, with an explanation right after every answer."
    - Chips "Untimed" and "Instant feedback", and a round play button.
  - **Mock Exam**
    - Allowance chip: "1 of 1 left this week" (green) or "Used this week" (neutral).
    - Eyebrow "Real TOPCIT simulation".
    - Body: "A full timed run across all four domains. You get an estimated TOPCIT score at the end."
    - Chips "75 questions", "150 min" and "Scored", plus the note "Once a week · resets Mon, Oct 26".
    - Once used, the card is disabled (0.5 opacity, Std §6.3) and the note reads "Next mock unlocks Mon, Oct 26".
- **Recent sessions:**
  - The heading shows a count. A sort toggle switches between "Newest first" and "Oldest first".
  - The list uses the timeline layout (Std §6.11). Each card shows the title, a mode chip, meta (domain, or "All domains · est. 612" for mocks) and the result (e.g. "9/12").
  - Pagination: 5 per page (Std §6.10).
  - Clicking a card opens **S9** for that session.
  - Empty state: "No sessions yet" with a "Go to Review" button.

---

## S7 — Test interface, Zen Mode

**Layout:** full screen with no app shell. The page is 100vh in a column: header, then body, then a floating footer.

- **Header bar:**
  - Logo and the title "Zen Mode".
  - A progress strip of one segment per question:
    - Grey: not answered.
    - `green-500`: correct.
    - Red stripes: wrong.
    - `green-300`: model answer shown.
    - A flag dot when flagged.
    - Clicking a segment jumps to that question.
  - The text "n / N" for questions checked.
  - The text-zoom control: −, five dots, + (question text 14–22px).
  - An exit button, which opens the "Leave Zen Mode?" dialog.
- **Question header:** domain code tile and name, then "Question N". To the right of the "Multiple choice · 5 pts" label is a **borderless flag icon** that toggles flagged/unflagged.
- **Question card:**
  - The question text.
  - Optional "Example" blocks, which can be text, code (`<pre>`, mono), candidate chips, a table with caption, a UML class diagram, or a ring diagram.
- **Answer area:**
  - Instruction text ("Select one answer" / "Type a term for each blank" / "Answer each subproblem") and a status ("Answer saved" / "Checked").
  - **Multiple choice:** numbered option buttons (radio behaviour).
  - **Short answer:** labelled inputs Ⓐ Ⓑ Ⓒ.
  - **Descriptive / Performance:** subproblem tabs, a textarea with a character count, and "(N points)".
- **Feedback** after Check:
  - "Nailed it!" (green) or "Not quite — here's why" (red), with the explanation.
  - Short answer shows the answer key.
  - Subproblems show "Model answer · Question n".
- **Footer:**
  - Ink primary button: "Check answer", then "Next question", then "Finish" on the last question. Subproblems use "Show model answer".
  - The `Enter` keyboard hint, e.g. "Enter to check".
  - "‹ Previous" and "Next ›" buttons.
  - A **Tools** menu (Calculator · Compiler · UML tool · Annotate).
  - "Finish session" (green-700 pill) at the bottom-right.
- **Annotate:** a drawing layer over the page with a floating toolbar: pen, eraser, highlighter, hand, size, colour, undo/redo, clear and close.
  - Shortcuts: Ctrl/⌘+Z undo, Ctrl/⌘+R redo, Delete clears all, ? shows the shortcut list.
- **Dialogs** (Std §6.5):
  - **Exit:** "Leave Zen Mode?"
  - **Finish with unanswered questions:** "Submit with N questions unanswered?"
  - The safe action is the primary button.

## S7b — Diagnostic (pre-assessment)

The diagnostic uses S7's layout, with these differences:

- **Title:** "Diagnostic assessment". There's no instant feedback (no Check button).
- **No black "Next question" button.**
  - The "Enter for next" hint sits at the **bottom-left**.
  - "‹ Previous" and "Next ›" sit at the **bottom-right**.
- **Flag:** a borderless icon placed **right of** the "Multiple choice · 5pts" label.
- **Finish session** opens a confirmation:
  - Title: "Are you sure you want to finish?"
  - Body: "You have N unanswered questions. Unanswered questions are scored as incorrect, and you can't change answers after finishing."
  - When everything is answered, the body changes to a confirmation that every question has been answered.
  - Buttons: green "Keep working" and danger "Finish session".
- **After finishing:** go to S3 with the roadmap built from the diagnostic.

## S8 — Test interface, Mock Exam

**Layout:** full screen with three areas: a left question panel, the problem-solving area, and a footer bar.

- **Header:**
  - Logo and the title "Mock Exam".
  - Chip "Timed · scored" (ink).
  - Countdown timer, e.g. "01:12:30 / 02:30:00", with the label "Time remaining" and a progress line.
  - Text zoom control.
  - Meta text: "Test date Oct 25, 2026" and "Session no. 021".
- **Left panel:**
  - **Question list:** collapsible groups M1–M4 ("+" / "−", plus expand all). Each item has an answered checkbox mark, the label, the type, a flag mark and the points.
  - **Tracking progress table:** columns Module · Left · Review · Total, plus an "All" row.
- **Main area:**
  - Label "Problem solving area" and the current domain.
  - **Question card:** the number, the type, the points, and the outlined "Flag" / "Flagged" button (Std §6A). The question body is the same as S7.
  - **Answer card:** the same as S7, but **with no feedback**.
- **Domain tabs:** M1–M4 tabs that jump to the first question of each domain.
- **Footer bar** (64px, top border):
  - Left: Calculator, Compiler and UML tool buttons.
  - Right: "‹ Previous", "Next ›", and the green "Finish session".
- **Tool panels** float above the footer:
  - **Calculator:** display and a 4×5 keypad (C ⌫ ( ) 7 8 9 ÷ 4 5 6 × 1 2 3 − 0 . = +). "=" is ink and the operators are green-50.
  - **Compiler:** language tabs (Java / Python / C), a code textarea, an Output panel, and "▶ Run".
  - **UML tool:** "+ Class" and "Clear" buttons. Class boxes can be dragged by their header and have editable name and body fields. Empty state: "Add a class to start sketching. Drag a class by its header."
- **Timer:** when it reaches 0, the exam auto-submits.
- **Saving:** progress is saved locally and restored on reload. A toast tells the user the session was resumed.
- **Dialogs:** "Quit the mock exam?" and the unanswered-questions submit dialog.

## S9, S10, S11, S12 — see below

Session results, the read-only question view, Library and Practice setup are specified in full in the sections that follow.

## S13 — Progress

- **Header:** H1 "Progress", with "Measured against your previous performance." underneath.
- **Score card** (green):
  - "Your estimated TOPCIT score" with **612** / 1000 and "Range: 590–635".
  - A "↑ 48 vs previous" chip, and a link to the Mock Session.
  - "Level progress" with "188 pts to Level 5", and the **level meter** (Std §6.14) showing the marker "You're here · Level 4". Each segment shows a pop-up on hover or focus.
  - **Biggest gain row** (Std §6.12): the "M3 3.5" tile, "Cryptography", "M3 Systems & Security · up to +30 pts", "20% mastery" and a play button.
- **Analysis card** with three file tabs:
  - **Score trend** (Activity):
    - A line chart of mock totals with a y-axis of 400–700 and a "Level 4" band.
    - The points are focusable. The best point gets a "Best" tag.
    - The hover pop-up (Std §6.13) shows "Mock Session #N", the date, the total, the change and "Click to view results".
    - Clicking a point opens S9.
  - **Knowledge map:**
    - An "overall" ring (44%) with "Level 3".
    - Four domain columns, each with its code and %.
    - Section tiles coloured weak / building / strong / not started, with a "Next" marker. Hovering shows the name and score.
    - The selected section opens a detail row with Practice.
    - Legend: "Weak · under 55%" · "Building · 55–74%" · "Strong · 75%+" · "Not started".
  - **Study radar:** the same as on the Dashboard.
- **Lower card** with file tabs:
  - **By domain:** a domain dropdown (code and name), the comparison label "Previous Mock Session #5", and section rows with number, name, %, and change.
  - **Mock Exam scores:** a timeline list (Std §6.11), 3 per page with pagination, sortable ascending or descending. Each row shows the change vs the previous attempt and a "Latest" or "First attempt" label. Clicking a row opens S9 (⚠ the prototype still opens the old page).
- **New user:**
  - Score card: "Take your first Mock Exam to get an estimated score." with "Go to Review".
  - Analysis card: "No attempts yet".

## S14 — Account (Profile · Study Goal · Settings · Privacy)

**Layout:**

- **Header:** a back button, the H1 (the tab name) and a subtitle.
  - Profile: "Your personal details and sign-in."
  - Study Goal: "Your exam date and target level."
  - Settings: "Notifications and preferences."
  - Privacy: "Keep your account secure."
- **Body:** a left vertical tab list headed "Account" (Profile · Study Goal · Settings · Privacy, each with an icon; the active tab is outlined). The content card is on the right.
- **Entry points:** the sidebar's **Settings** item opens the Settings tab. The profile menu items open their tab, and the sidebar collapses.

**Profile tab**

- **Personal info:** "How you appear in Pebble."
  - The section is locked by default and has an "Edit" button. While editing it shows "Cancel" and "Save"; Save becomes "Saving…" while busy, then shows a "Saved" flash.
  - Shows the MK avatar, the name, and "Member since January 2025". While editing, a "Change photo" button appears.
  - Fields: First name, Last name, and Email (read-only).
- **Security:** "Sign-in and sessions."
  - A "Google account · Connected" row.
  - A "This device" row: "Chrome on Windows · Manila · active now".
  - Outlined "Sign out of all devices" button.
  - Danger "Delete account" button.

**Study Goal tab**

- **Exam date:** "Your study plan is paced to this date." Locked with "Edit"; while editing it shows round cards (round, date, status).
- **Target level:** "The score you're aiming for." Locked with "Edit"; while editing it shows the five level cards with the "Common goal" chip.

**Settings tab**

- **Notifications:** "Choose what Pebble tells you about." Switches:
  - "Study reminders": "A daily nudge when it is time to study"
  - "Weekly progress report": "Email summary every Sunday"
  - "New question sets": "When new questions are added for your weak areas"
- **Reminders:** "A nudge at the time you usually study."
  - A time input (default 20:00).
  - Day pills M T W T F S S.
- **Dark mode** switch: "Easier on the eyes for late-night review."
- **Export data:** "Download your scores, sessions and study plan." Buttons "Export as CSV" and "Export as PDF", with a confirmation line after either.
- **Report a problem:** "Found a bug or a wrong answer? Tell us and we'll look into it." The button "Report a bug" opens a dialog:
  - Title "Report a problem" and "We'll reply to minji.kim@gmail.com if we need more details."
  - **Type of issue:** pills Bug · Wrong answer · Content issue · Account · Other.
  - **Where did it happen?** A select with Dashboard · Study plan · Library · Review · Mock Exam · Progress · Settings · Other.
    - The prototype also lists "Browse"; drop it.
  - **What went wrong?** A textarea (maximum 1000 characters, counter "n / 1000"). Placeholder: "What did you do, what did you expect, and what happened instead?" It's required, and its error shows once the field loses focus.
  - **Buttons:** "Cancel" and an ink "Send report" (shows "Sending…" while busy). Success shows a toast.

**Privacy tab**

- **Change password:** "Use at least 8 characters with a number and an uppercase letter."
- **Fields:** Current password, New password, Confirm new password. One eye toggle shows or hides all three.
- **Live checklist:** "8+ characters", "A number", "An uppercase letter", "Passwords match". Each line shows ✓ when met.
- **Button:** ink "Update password" (shows "Updating…" while busy), followed by a result message.

---

# Library, Practice setup and Session results (S11, S12, S9, S10)

These sections were written for the earlier Library/Results handoff and are included here unchanged.

## S11 — Library

### Layout (top → bottom, gap 24px)

1. **Header**
   - H1 "Library": 30px/700, letter-spacing −0.02em.
   - Subtitle "The TOPCIT question bank, organized by syllabus.": 13px, muted, 10px top margin.
   - The header has 212px right padding so it clears the top-right controls.
2. **Search row** (flex, gap 10px, wraps)
   - **Search input** (flex 1 1 320px)
     - Box: 48px tall, pill radius (999px), 1px `--pb-border`, background `--pb-surface`, 13px text, padding 0 48px 0 46px.
     - Search icon: 18px, muted, positioned 18px from the left.
     - Placeholder: "Search questions, sections or a number like 1.1.1-03".
     - Focus: the border changes to `--pb-ink`.
     - Clear (×) button: 32px circle, shown only when there's text. Hover background `--pb-surface-3`.
     - Pressing Esc clears the field.
   - **Question type select**, on the right
     - Box: 48px pill, padding 0 42px 0 20px, 13px/600. Custom 12px chevron; native appearance removed.
     - Options: All question types (default), Multiple choice, Short answer, Descriptive, Performance.
     - Hover and focus: the border changes to `--pb-ink`.
   - **Jump note** (below the row, 12px muted, 20px left padding, `role="status"`)
     - Text: "No matches in M1 · showing M4".
     - Shown only after an automatic tab switch.
3. **Domain tabs + panel** (folder-tab construction)
   - **Tab row**
     - Grid: 4 equal columns (`minmax(0,1fr)`), gap 4px, aligned to the bottom.
     - Tab shape: top corners 16px radius, padding 0 16px, 1px `--pb-border`.
     - **Active tab:** 104px tall, background `--pb-surface`, bottom border the same color as the surface. This makes it merge with the panel, which overlaps it by −1px.
     - **Inactive tab:** 96px tall, background `--pb-surface-2`, hover `--pb-surface-3`.
     - Height and background transition over 0.2s.
     - **Practice button (active tab only):** a separate 44px circular button, absolutely positioned at `right:6px; top:50%` (vertically centred), a sibling of the tab (not nested inside it). Icon: filled play triangle, 16px, ink, no resting border. The active tab gets extra right padding (56px) so the name never runs under it. **Hover:** 1.5px ink circle border (0.2s). **Click:** starts a practice exam (Zen layout) of all questions in that domain. `aria-label="Start M1 practice exam"`.
   - **Tab content** (column, gap 6px)
     - **Row 1:** the code on the left (12px/700; ink when active, muted when inactive). On the right, an 18px mastery ring with the % (12px/700, tabular numbers).
       - Ring: r 7.5, stroke 3, track `--pb-surface-3`, dasharray = pct × 47.12. The colour follows the mastery scale (see Tokens).
     - **Row 2:** the full domain name, 13px, line-height 1.3, clamped to 2 lines. Weight 700 when active, 500 when inactive.
     - **Row 3** (min height 20px), one of:
       - "33% completed": 11px/500 muted (domain completion %). Shown when no search or filter is on. Section and question counts are no longer shown.
       - "12 matches": 11px/700, colour `--pb-green-700` on `--pb-green-100`, pill with padding 2px 8px.
       - "No matches": 11px/600 muted. The whole tab drops to 0.55 opacity unless it's active; it stays clickable.
   - **Panel**
     - Background `--pb-surface`, 1px border, radius 0 0 22px 22px, padding 6px 26px.
     - When the tab changes, the content fades: opacity 0 and translateY(4px) for 150ms, then the content swaps.

### Section row (sections separated by 1px `--pb-divider` lines)

- **Layout:** flex row with 16px gap and 14px vertical padding. The left part is a toggle button with a 3-column grid: `36px | 1fr | 16px`, gap 12px.
- **Number:** "1.1", 12px/700 muted.
- **Name:** 15px/700. Next to it, a count of 12px muted: "24 questions · 2 subtopics". While a search or filter is on, it reads "6 of 24 questions · 2 subtopics".
- **Mastery bar:** max width 320px, 4px tall, track `--pb-surface-3`, fill uses the mastery colour. The % sits to the right (12px/700, min width 32px). If the user hasn't practised the section, it shows "—" with a `--pb-border-strong` bar.
- **Chevron:** 14px; rotates 180° when the row is open, with a 0.2s transition.
- **Practice button (primary)**
  - Size: 40px tall, pill, padding 0 18px 0 14px, 13px/600, play icon 14px + 6px gap.
  - Default: background `#353535`, text `--pb-surface`. Hover `#474747`.
  - Label: "Practice". While a search or filter is on: "Practice {n}".
  - Disabled when there are no matches: background `--pb-surface-3`, text muted, `not-allowed` cursor, title "No matching questions".

### Subtopic card (inside an open section; column, gap 8px; 48px left indent; 18px bottom padding)

- **Card:** 1px border, radius 16px, background `--pb-surface`.
- **Inner row:** flex, wraps, gap 12px 14px, padding 12px 12px 12px 16px.
- **Number:** "1.1.1", 12px/700 muted, min width 40px.
- **Name:** 14px/700, with a description below it (12px muted, one line with ellipsis).
- **Right-hand group** (gap 6px, pushed right):
  - **Questions toggle:** text button, 36px tall, padding 0 12px, 12px/600. Label "12 questions" (or "3 of 12 questions") followed by a chevron that rotates. Hover background `--pb-surface-3`.
  - **Practice (secondary):** 36px pill, padding 0 14px 0 10px, 1.5px `--pb-ink` border, background `--pb-surface`, 12px/600, play icon. Hover background `--pb-surface-2`. When disabled, the border is `--pb-border` and the text muted.
- **Inline question list** (opens under the row)
  - The list has a 1px `--pb-divider` top border and 6px padding.
  - Each question is a button in a grid of `72px | 1fr | auto`, gap 12px, padding 12px 10px, radius 12px. Hover background `--pb-surface-2`.
  - **Number:** "1.1.1-03", 12px/700 muted, tabular numbers.
  - **Preview:** 13px, line-height 1.5, clamped to 2 lines.
  - **Type badge:** 11px/600 on `--pb-surface-3`, pill, padding 3px 8px.
  - **Last result:** a 7px dot plus a label (11px muted). Not tried = `--pb-border-strong`, Correct = `--pb-green-500`, Wrong = `--pb-red-300`.
  - Clicking a question starts a session on that question.

### Empty state (when nothing matches in any tab)

- **Layout:** centred, 44px vertical padding.
- **Title:** 15px/700. With a keyword: “No questions match “{q}””. With only a type filter: “No questions of this type”.
- **Body:** “Try a different keyword, question number or question type.”, 13px muted, max width 360px.
- **Clear search button:** 40px tall, outline pill with a 1.5px ink border. It clears both the keyword and the type filter.

## S12 — Practice setup

This is a full page, not a modal. It has a max width of 880px, and its sections stack with a 24px gap.

### Header

- **Back button:** 36px circle, 1px `--pb-border-strong` border, arrow icon. Hover: background `--pb-surface-2`, ink border. It returns to the Library with the open section and list unchanged.
- **H1 "Practice setup":** 30px/700.
- **Breadcrumb:** 13px muted, aligned under the title (48px left margin). Text: "M1 Software Development · 1.1 Software Fundamentals".

### Settings card

Background `--pb-surface`, 1px border, radius 22px, padding 26px. Inside are 5 groups stacked with a 30px gap. Each group has a 15px/700 H2 and 12px of space before its controls.

**Shared control states**

- **Unselected:** background `--pb-surface`, 1px `--pb-border`. Hover: background `--pb-surface-2`, border `#353535`.
- **Selected:** background `#353535`, text `--pb-surface`. Hover: background `#474747`.
- **Disabled:** text `--pb-faint`, `not-allowed` cursor, no hover change.
- Transitions: background and border-colour over 0.2s.

**The 5 groups**

1. **Subtopics.** On the right of the heading is a summary: "2 subtopics · 24 questions".
   - **Chips:** wrapping row, gap 8px. Each chip is 44px tall, pill, padding 0 16px, 13px/600.
   - **Chip content:** a 14px check icon when selected, then "1.1.1 Intro to Software Engineering" and "· 12" (500 weight). The count follows the type filter.
   - **Behaviour:**
     - Tapping a chip adds it to the queue or removes it.
     - If the user tries to remove the last selected chip, an inline alert appears: "Keep at least one subtopic in the queue." (12px, `--pb-red-600`).
     - The alert disappears on the next change.
2. **Question type.** Chips: All types (default), Multiple choice, Short answer, Descriptive, Performance. Each is 44px tall with padding 0 18px.
   - Users can pick several types. Picking one turns off All.
   - Turning on all four switches back to All; turning off the last one also switches back to All.
   - A type is disabled when the selected subtopics have no questions of that type.
3. **Number of questions.** A 5-column equal grid with gap 8px. Each cell is 48px tall, radius 12px, 14px/600, tabular numbers.
   - Options: 5, 10, 20, 50, All (N). Options larger than the pool are disabled.
   - Default: 10. If the chosen number is larger than the pool, "All (N)" becomes the selected option.
4. **Time limit.** A grid of `repeat(auto-fit, minmax(88px,1fr))` with the same cell style.
   - Options: No limit (default), 5, 10, 20, 30, 60 min.
5. **Check answers.** A radio group in a grid of `repeat(auto-fit, minmax(240px,1fr))`, gap 8px.
   - **Card:** padding 16px, radius 16px. It contains an 18px radio circle, a title (14px/700) and a description (12px muted, line-height 1.5).
   - **Selected card:** ink border, background `--pb-surface-2`, filled 8px dot in the circle.
   - **Options:**
     - **After each question** (default): "See the answer and explanation right away, like Zen Mode."
     - **At the end:** "Answer everything first, then review your results, like a Mock Exam."

### Footer bar (stays on screen)

- **Position:** sticky, 16px from the bottom.
- **Bar:** pill, 1px border, background `--pb-surface`, padding 10px 10px 10px 22px, shadow `0 12px 32px rgba(0,0,0,.08)`.
- **Left side:** summary text in 13px/600, e.g. "10 questions · No limit · Check after each".
- **Right side:** "Start practice" button, 44px pill, 14px/600, play icon, `#353535` → `#474747` on hover. It's disabled (background `--pb-surface-3`, muted text) when the pool is 0.

## S9 — Session results (all modes)

Full spec: `docs/UI Design Standards.md` §6.18. The summary below is enough to build from.

**Entry points**, which all use one identical layout:

- Finishing a Zen, targeted or Mock session.
- Clicking a **Recent sessions** card in Review.
- In the prototype, past sessions synthesize answers that match their recorded score; load the real stored answers instead.

**Canvas:** max width 820px, centred, cards stacked with a 16px gap. The page background is the dotted grid: `radial-gradient(rgba(53,53,53,0.1) 1.2px, transparent 1.7px)`, 26×26px tile, offset 13px. The header has no progress tracker bar and no text zoom control.

**1. Hero card** (`surface`, 1px `border`, radius 24px, padding 28px, flex row with a 24px gap, no wrapping)

- **Score ring:** 112px circle with a conic `green-500` fill showing got/max points of the auto-scored questions. Inside is an 86px disc with "60/75" (20px / 700) and "points" (11px / 600, muted).
- **Right column** (flex 1, column, gap 10px):
  - **Title:** "Zen Session #N complete" or "Mock Session #N complete", 22px / 700, letter-spacing −0.02em.
  - **Chips:** "N correct" (`green-100` / `green-700`) and "N missed" (`red-50` / `red-700`), 11px / 600 pills with padding 4px 10px.
  - **Action row** (gap 16px, 6px top margin):
    - **Primary button:** ink, 42px pill, padding 0 22px, 13px / 700, `#353535` → `#474747` on hover. Its label depends on the session:
      - "Review answers" if anything was missed. It opens the read-only view at the first missed question, and Previous/Next cover all questions.
      - Otherwise "Next lesson", which starts the next undone lesson in Today's plan.
      - Otherwise "Back to dashboard".
    - **Text link** "Back to dashboard": 13px / 600, underlined with a 3px offset, 44px hit area. It's hidden when the primary button already says "Back to dashboard".
    - There is **no Retry** action.

**2. Your estimated TOPCIT score card** (radius 20px, padding 20px 22px, gap 18px). Shown after every session type, not only mocks.

- **Header:** H2 "Your estimated TOPCIT score" (17px / 700) on the left; "Level 4" pill on the right (11px / 700, `green-700` on `green-100`, padding 4px 12px).
- **Score row:** 612 (34px / 700, `green-700`) with "/ 1,000" (15px muted); under it "Estimated range: 590–635" (12px muted). On the right "+48 points" (13px / 700, `green-700`).
- **Progress toward next level:** row with "Progress toward Level 5" (12px muted) and "188 points remaining" (12px / 700); 10px bar (`green-500` on `surface-3`, 61.2%); scale labels 0 · 500 · 1,000 (11px muted).
- **Competency changes** (top border `divider`, 18px above): H3 "Competency changes" (15px / 700) with "Since previous assessment" (11px muted) on the right. One block per domain in this session, gap 16px:
  - Line 1: domain name (13px / 700) and change in percentage points on the right: "+2 pp" (`green-700`) or "−5 pp" (`red-700`), 13px / 700.
  - Line 2: grid `1fr | 1fr | 36px`, gap 14px, 7px bars on `surface-3`: left = previous mastery (`border-strong` fill), middle = current mastery (`green-500` if up, `red-700` if down), right = current % (11px muted, right-aligned).
  - Legend underneath: dots "Previous" (`border-strong`) and "Current" (`green-500`), 11px muted.
- Domains with no questions in the session are not listed. Score, level and ranges are sample values: bind them to the real estimate model.

**3. Questions card** (radius 20px, padding 20px 22px)

- **Header row:** H2 "Questions" on the left. On the right:
  - A segmented filter: a pill track with 1px `border`, 3px padding and 2px gap. Options are All · Correct · Wrong · Self-check, each 32px tall, 12px / 600 with an 11px / 700 muted count. The active option has a `surface-3` fill and 700 weight. An option with 0 questions is disabled (`faint` text).
  - There is **no sort select** (the question-order toggle was removed). Rows are always in question order.
- **Rows** (column, gap 8px):
  - Each row is a card: 1px `border`, radius 14px, padding 10px 12px. Hover: `surface-2` background and ink border.
  - Top line is a grid of `36px | 1fr | auto | 14px`:
    - Number tile (36px, radius 10px). Correct: `green-100` / `green-700`. Wrong: `red-50` / `red-700`. Self-check: `surface-3` / ink.
    - Text column: **"M1 Software Dev · Multiple choice" on top** (11px muted), then the question text (13px / 600, ellipsis).
    - Points: "5 / 5 pts" in `green-700`, "0 / 5 pts" in `red-700`, or "Self-check" in muted.
    - Chevron.
  - **Wrong rows only** get a detail line underneath: 48px left indent, `divider` top border, 12px text, line-height 1.5, **one line** (wraps only if needed), plain ink with no red/green highlight: "Your answer <value> · Correct <value>". Labels are muted. Your answer = chosen option, typed blanks, or "No answer". Correct = right option, or answer keys labelled Ⓐ Ⓑ Ⓒ. There is no "Why" row.
  - **Empty filter:** "No missed questions. Nice work." for Wrong, otherwise "No questions here."
- **Pagination:** 5 rows per page, following standards §6.10. On the left, "1–5 of 14" (12px muted). On the right, 32px prev and next buttons with 32px page pills; the current page has a 1.5px ink ring. Hidden when there's only one page. Changing the filter or sort resets to page 1.
- There's no total row and no All/Missed tabs.

**4. Read-only question view (S10)**

- **Opening it:** click any row, or "Review answers". The question opens in the interface it came from: the Zen layout, or the full Mock layout with its sidebar, timer and footer.
- **Locked:**
  - Answers are shown as checked: correct and wrong colours on options and blanks, plus the explanation.
  - Options, blanks and textareas can't be edited.
  - Flag does nothing.
  - Hidden: Check answer, tools, annotation, Exit, and the Mock footer tools (Calculator, Compiler, UML).
- **Header chip:** "Read-only · Q3 of 16" (`surface-3` / ink).
- **Navigation:** Previous and Next step through the Questions list in its **current filter and sort**. In Zen, the header segments jump straight to a question; in Mock, the sidebar tiles do.
- **Back to results:**
  - Zen: a fixed button at the bottom right (green-700 pill).
  - Mock: the footer's finish button, relabelled.
  - Going back keeps the filter, sort and page.

**State**

```
finished: bool; pmode: 'zen'|'mock'|'targeted'
rsFilter: 'all'|'right'|'wrong'|'self'; rsSort: 'order'|'type'; rsPage: number
rsView: questionIndex|null      // read-only view open
rsOrder: number[]               // nav order = current filtered/sorted list
rsPast: { title, mode: 'zen'|'mock', from } | null   // opened from Recent sessions
```

### Library, Practice setup and Results — interactions & state

### Search

- **What it matches:** question text, section names, subtopic names and question numbers. It isn't case-sensitive.
  - If a section or subtopic name matches, all of its questions count as matches.
- **Highlighting:** the matching part of names and previews gets background `--pb-green-100`, text `--pb-green-700`, radius 3px.
- **While a keyword is active:**
  - Sections and subtopics with no matches are hidden.
  - Every matching section opens automatically, and so does every matching subtopic's question list.
  - The user can still collapse any of them; those collapses reset when the keyword changes.
- **Tab switching:**
  - If the current tab has no matches, the view switches to the first tab that has matches and shows the jump note.
  - If the current tab has matches, the view stays; other tabs show their match counts.
  - If the user clicks a tab, the jump note is cleared.
- **Clearing the keyword** brings back the tab the user was on before the automatic switch.
- **Type filter:**
  - It stacks with search, and counts and Practice labels follow it.
  - Without a keyword it doesn't open sections automatically; it only changes counts and lists.
  - When Practice is opened, the active filter becomes the starting question type on the setup page.

### Browsing (no keyword)

- Only one section is open per tab, and one question list is open within it.
- What's open is remembered separately for each tab (M1–M4). By default, the first section of each tab is open.

### Practice

- **Section Practice** opens the setup page with all of that section's subtopics selected.
- **Subtopic Practice** opens the setup page with only that subtopic selected; the section's other subtopics are listed but not selected.
- **Start practice** sends `{ domain, subtopicIds[], types[], count, timeLimitMin, check: 'each' | 'end' }` to the session engine.
  - `timeLimitMin > 0` → show the Mock-style timer bar.
  - `check: 'end'` → defer feedback to the results review.
  - **⚠ Not built yet:** the prototype always starts Zen Mode with domain-level sample questions and ignores the time limit and check mode.

### Motion

- Hovers on backgrounds and borders: 0.2s.
- Chevron rotation: 0.2s.
- Tab content swap: 150ms fade and slide.
- Mastery ring: stroke-dasharray animates over 0.4s.
- Respect `prefers-reduced-motion`.

### Accessibility

- Tabs: `role=tablist/tab` with `aria-selected`.
- Toggles: `aria-expanded`.
- Chips: `aria-pressed`.
- Check-answers group: `role=radiogroup/radio` with `aria-checked`.
- All hit targets are at least 36px tall (44px on the setup page).

## State

```
libQ: string                  // keyword
libType: 'all'|'mc'|'short'|'desc'|'perf'
libDom: 'M1'..'M4'            // active tab
libPrevDom: string|null       // tab to restore when search clears
libJump: string|null          // jump note text
libOpen: { [dom]: { sec: sectionId|null, qs: subtopicId|null } }  // browse memory per tab
libSClosed / libQClosed: { [id]: true }  // user collapses during a search (reset on keyword change)
ps: { dom, sec, subs: {[subId]: bool}, types: string[], n: number|'all', time: 0|5|10|20|30|60, check: 'each'|'end' }
```

**Data shape:**
`Domain { code, name, pct, sections: Section[] }`
→ `Section { num, name, pct|null, subtopics: Subtopic[] }`
→ `Subtopic { num, name, desc, questions: Question[] }`
→ `Question { num: '1.1.1-03', type: 'mc'|'short'|'desc'|'perf', text, lastResult: 'none'|'correct'|'wrong' }`

**Real data needed:**

- The full syllabus: M1 has 7 sections and M2 to M4 have 5–7 each, with 2 subtopics per section.
- The prototype's questions (12 per subtopic) are generated from templates. Replace them with the real bank.

---

# Design tokens (quick reference — full set in Std §2)

| Token                               | Light    | Dark    |
| ----------------------------------- | -------- | ------- |
| --pb-surface                        | #F9F9F7  | #1B1B1A |
| --pb-surface-2                      | #F3F3F1  | #232322 |
| --pb-surface-3                      | #EEEEEC  | #2B2B2A |
| --pb-border                         | #EAEAEA  | #333332 |
| --pb-border-strong                  | #DCDCDC  | #444443 |
| --pb-divider                        | #F0F0F0  | #2A2A29 |
| --pb-ink                            | #353535  | #ECECEA |
| --pb-ink-hover                      | #474747  | #D4D4D2 |
| --pb-muted                          | #696969  | #A6A6A4 |
| --pb-faint                          | #A3A3A3  | #8A8A88 |
| --pb-green-700                      | #137A3C  | #C5D8C5 |
| --pb-green-500                      | #6CC487  | #A9C4AB |
| --pb-green-300                      | #A8D5B0  | #6F8A71 |
| --pb-green-100                      | #DDF7E7  | #B8CFB9 |
| --pb-red-600                        | #D3253F  | #F0707F |
| --pb-red-300                        | #E0848F  | #A8505C |
| --pb-red-700                        | #B03A4D  | #F59AA5 |
| --pb-red-50                         | #FDF0F2  | #3A2226 |
| --pb-green-800                      | #0F6531  | #D8E6D8 |
| --pb-green-200                      | #CDE8D2  | #A9C0AA |
| --pb-green-150                      | #D3EEDB  | #B3C9B4 |
| --pb-green-50                       | #EEF8F0  | #C5D8C5 |
| --pb-disabled                       | #BDBDBD  | #5C5C5B |
| --pb-shade (RGB triplet for rgba()) | 53,53,53 | 6,6,6   |

Values are copied verbatim from the prototype's `:root` and `[data-theme="dark"]` rules. Dark mode is applied by setting `data-theme="dark"` on the root element.

**Dark-mode green = sage.** In dark mode the green family is the sage `#C5D8C5` (Zen card, Up next, active nav, chips, badges). Any element with a `green-50` or `green-100` **background** is a _sage surface_; inside it re-scope the tokens so content stays readable: ink `#2B3A2D`, ink-hover `#1F2B21`, muted `#4E5F50`, faint `#5E6F60`, green-700/800 `#2B3A2D`, green-500 `#4F7A57`, surface `#E3EDE3`, surface-2 `#D6E3D6`, surface-3 `#CCDACC`, border `#A9C0AA`, border-strong `#8FA991`, divider `#B3C9B4`. The prototype does this with one CSS rule keyed on those backgrounds; in a real codebase implement it as a `sage` surface variant (scoped theme class).

- **Rules:** never use pure #FFFFFF. Base surface is #F9F9F7, stepping to #F3F3F1, then #EEEEEC.
- **Mastery scale:** below 55% (the weak threshold) → `--pb-red-300`. 55–74% → `--pb-green-300`. 75% and above → `--pb-green-500`. Not practised → `--pb-border-strong`.
- **Type:**
  - Font: Inter 400/500/600/700, falling back to system-ui.
  - Sizes: 30 / 15 / 14 / 13 / 12 / 11px.
  - Sour Gummy is used only for the logo wordmark (`assets/fonts`).
- **Radii:** pill 999px; cards 22px (panel, setup card), 16px (tabs, subtopic cards, check cards), 12px (grid cells, question rows), 3px (highlight).
- **Spacing:** 4 / 6 / 8 / 10 / 12 / 16 / 24 / 26 / 30px.
- **Shadow:** only the sticky footer bar has one: `0 12px 32px rgba(0,0,0,.08)`.
