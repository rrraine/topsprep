# BUILD_SCREENS.md: instructions for building every Pebble screen

**Who this is for:** an AI coding agent, or a developer, rebuilding every visual screen of Pebble in a real codebase.

**What to read:**

- `SCREEN_SPECS.md`: what each screen contains.
- `docs/UI Design Standards.md` (shortened to "Std"): tokens and components.
- `screenshots/`: what each screen looks like.

Work through the phases below in order. Each screen has a checklist; tick every item before you move on.

---

## Phase 0: Ground rules

1. **Priority order of sources:**
   1. `SCREEN_SPECS.md`
   2. `docs/UI Design Standards.md`
   3. `screenshots/`
   4. `Pebble v4.dc.html`, the live prototype. Open it in a browser with `support.js` beside it.
2. **Don't port the prototype's code.** It is a single-file design component with inline styles. Rebuild it using the target codebase's framework, router, state management and styling approach.
3. **Reuse before you create.** Search for existing components and extend them with variants.
4. **Hard design rules** (CLAUDE.md):
   - Never `#FFFFFF`. The base surface is `#F9F9F7` → `#F3F3F1` → `#EEEEEC`.
   - Ink is `#353535`, with hover `#474747`.
   - Clickable cards on hover: the border goes to ink and the background goes one step deeper, with a 0.2s transition on background and border-colour.
5. **Ask the human before:**
   - changing existing data models or APIs;
   - deleting existing screens;
   - adding dependencies.
6. **Don't build:** the old Browse screen, the old past-session page, or the legacy `isPractice` quiz.

## Phase 1: Inspect the codebase (no code yet)

1. Find the router, the theme/token file, the shared UI components, the API client, the auth flow and any existing session engine.
2. Write a plan listing:
   - the files to create or change;
   - the components to reuse versus build;
   - the token mapping;
   - the route map (use the "Route (suggested)" column in `SCREEN_SPECS.md`).

## Phase 2: Foundations

1. **Tokens.** Map every `--pb-*` token in Std §2 to the theme, in light and dark. Dark mode is applied with `data-theme="dark"` on the root element. After that, components may use only tokens; no raw hex.
2. **Typography.**
   - Inter 400/500/600/700, with system-ui as fallback.
   - Sour Gummy (from `assets/fonts`) for the "pebble" wordmark only.
   - Type scale per Std §3.2. Form controls use `font-family: inherit`.
3. **Global CSS.**
   - `scrollbar-gutter: stable` on the main scroll container.
   - Focus-visible rings.
   - `prefers-reduced-motion` turns off animations.
   - Keyframes `pbspin` (spinner) and `pbtoast` (toast entrance).
4. **Assets.** Copy `assets/`: the logo (light and dark), `welcome`, `studying-bro` and `search` illustrations (light and dark variants), and the fonts.

## Phase 3: Shared component library

Build these first, with every state. If the codebase has Storybook (or similar), add a story for each.

| Component                             | Variants and states                                                                                                                                 | Spec               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Button                                | primary (ink), secondary/outline, green, danger, text link, ghost, icon (44px circle); sizes 36/40/42/44/48; disabled; busy (spinner + `aria-busy`) | Std §6.1           |
| TextField / PasswordField             | 48px pill; focus; error with message and `aria-invalid`; password eye button                                                                        | Std §6.2           |
| SearchInput                           | icon, clear (×), Esc to clear                                                                                                                       | Std §6.16          |
| PillSelect                            | native select with custom chevron                                                                                                                   | Std §6.16          |
| Card / ClickableCard                  | off-white and green; hover rule; disabled (0.5 opacity)                                                                                             | Std §6.3           |
| Chip / Badge                          | status colours                                                                                                                                      | Std §2.3, §6.4     |
| ChoiceChip, ChoiceGridCell, RadioCard | selected (ink), unselected, disabled                                                                                                                | Std §6.17          |
| Tabs: FileTabs, SegmentedToggle       | `role` and `aria` attributes                                                                                                                        | Std §6.9           |
| Pagination                            | range text, prev/next, page pills                                                                                                                   | Std §6.10          |
| Timeline list                         | date column, rail, dots                                                                                                                             | Std §6.11          |
| Section row                           | number tile, title, chip, play button                                                                                                               | Std §6.12          |
| Chart pop-up                          | shown on hover and focus                                                                                                                            | Std §6.13          |
| Level meter                           | 5 levels, range band, "You're here" marker                                                                                                          | Std §6.14          |
| MasteryBar, MasteryRing               | colour scale: under 55% red-300, 55–74% green-300, 75%+ green-500, not practised border-strong                                                      | Std §6.16          |
| Dialog                                | scrim, focus trap, Esc closes, safe action is primary                                                                                               | Std §6.5           |
| Popover                               | anchored to its trigger; becomes a bottom panel below 640px                                                                                         | Std §6.6           |
| Toast                                 | bottom center, success or warning                                                                                                                   | Std §6.7           |
| Switch                                | on/off track and knob                                                                                                                               | prototype Settings |
| Streak mark, Done check               | fire icon, green check                                                                                                                              | Std §6.15          |
| EmptyState                            | dashed border, title, body, one CTA                                                                                                                 | Std §5.1           |

**Checkpoint:** every component renders correctly in both themes and passes keyboard navigation.

## Phase 4: App shell (G)

- [ ] Sidebar:
  - 236px expanded, 84px collapsed, width animating over 0.2s.
  - The collapse toggle is pinned to the bottom, so the nav icons don't move.
  - Clicking empty sidebar space also toggles it.
  - The active item gets a `green-100` fill.
  - Settings sits below a separator.
- [ ] Top-right bar:
  - Notification bell with unread badge and a popover ("Mark all as read", plus an empty state).
  - Avatar "MK" (no chevron) opening the profile menu:
    - The name/email block is not clickable.
    - Items: Profile, Study Goal, Settings, Privacy.
    - A **Night mode** switch with a moon icon, below Privacy.
    - **Log out** in red.
- [ ] Popovers close on an outside click and on Esc.
- [ ] Guided tour engine:
  - Spotlight cutout and a card with Back / Next / Done and a close button.
  - Arrow keys and Esc work.
  - Step data per screen is in `SCREEN_SPECS.md` (G) and the prototype's `TOURS` constant.
- [ ] Toast host.
- [ ] Page headers reserve 212px on the right for the top bar.

## Phase 5: Screens, in build order

Build each screen against its section in `SCREEN_SPECS.md` and its screenshots. After each screen, compare it with the prototype at 1440px and 900px wide, in light and dark.

### 5.1 S1: Log in / Register (screenshots 01, 02)

- [ ] Two-column grid that stacks on narrow screens. The brand panel has the illustration and three expandable feature cards (one open at a time).
- [ ] Theme toggle at the top-left.
- [ ] Log in form:
  - Email and password fields (eye button), "Forgot password?" link.
  - Primary "Log in" with busy state, an "or" divider, "Continue with Google".
  - "Register now" link.
- [ ] Register form:
  - First and last name side by side, email, password with the live hint, confirm password.
  - Terms line and a "Log in" link.
- [ ] Validation:
  - Errors show when a field loses focus or after a submit attempt.
  - Use the exact error copy from the spec.
  - Enter submits.
- [ ] Routing after success: new user → S2; returning user → S4.

### 5.2 S2: Onboarding (03–06)

- [ ] Header: Back (hidden on step 1), "Step N of 3", three progress bars.
- [ ] Step 1: exam round radio cards with "Registration Open" and "Upcoming" chips, plus "Undecided".
- [ ] Step 2: five level cards ordered 5 → 1, with "Common goal" on Level 3.
- [ ] Step 3: the recommended diagnostic card. "Start assessment" → S7b; "I'll choose my own plan instead" → step 4.
- [ ] Step 4: domain multi-select cards with topic chips and the "N selected" / "Pick at least one" counter. Continue → S3.
- [ ] Continue stays disabled until the step has a valid choice.
- [ ] Save the exam date and target level to the user's profile, and load them back into S14.

### 5.3 S3: Suggested roadmap (07)

- [ ] The subtitle changes depending on whether the user came from the diagnostic or chose focus areas.
- [ ] Readiness card: ring, goal chip and note.
- [ ] Focus areas: rows with mastery bars and "Priority" chips.
- [ ] Study sequence: a numbered list; the first item has an ink tile and "Start here".
- [ ] "Go to dashboard" → S4.

### 5.4 S4: Dashboard (08, 28)

- [ ] Greeting header.
- [ ] Countdown card with the animated hourglass (reduced motion: static).
- [ ] "Up next" hero card with the illustration. Primary "Start session", outlined "View plan".
- [ ] Weak areas / Study radar card with file tabs:
  - Weak areas: domains sorted weakest first, with a "Focus" chip below 55%.
  - Study radar: a four-axis SVG radar comparing two attempts, plus a selectable list with a callout.
- [ ] Week / Month card:
  - Week: day bars and "x / y lessons done today" with the done check.
  - Month: streak (fire icon), heatmap with previous/next arrows (last 2 months), selected-day text and legend.
- [ ] New-user state: every card shows its empty state, and the hero becomes "Take the diagnostic".

### 5.5 S5: Study plan (09, 10)

- [ ] Week pill opening the calendar popover. It has the legend and "Go to today" / "Close", and stays open after a date is picked.
- [ ] Previous/next arrows and seven day tiles; the selected tile is ink.
- [ ] "Go to today" link when away from the current week.
- [ ] Day panel:
  - Session rows (Std §6.12) with "Why: …" and a "Completed" chip.
  - The whole row starts the lesson.
  - Lessons complete **only** when their session is finished.
- [ ] Weekly focus: stacked bar and legend. Selecting a domain highlights it in both.

### 5.6 S6: Review (11)

- [ ] Zen and Mock mode cards, side by side.
- [ ] Mock weekly allowance: the chip and note copy both change once it's used, and the card becomes disabled.
- [ ] Recent sessions: timeline list, newest/oldest toggle, 5 per page.
  - Clicking a card opens S9 for that session, using the same component as live results.
- [ ] Empty state.

### 5.7 Test interface: build one shell with three modes

Build a single `TestSession` shell configured by mode (`zen | diagnostic | mock | targeted`) plus a `readOnly` flag. Don't build separate pages.

**Question renderer** (shared by every mode):

- [ ] Question text, with zoom levels: question text 14/16/18/20/22px, options 13/14/15/17/19px, code 12/13/14/16/18px.
- [ ] Example blocks: text, code (mono), candidate chips, table with caption, UML class diagram, ring diagram.
- [ ] Answer types:
  - Multiple choice: radio option buttons.
  - Short answer: inputs labelled Ⓐ Ⓑ Ⓒ.
  - Descriptive / Performance: subproblem tabs, a textarea with character count, and points.
- [ ] Feedback panel: "Nailed it!" / "Not quite — here's why", the answer key, or "Model answer".

**S7 Zen (14, 29)**

- [ ] Header:
  - Progress segments: correct, wrong (striped), model, unanswered, with flag dots. Clicking a segment jumps there.
  - "n / N", the zoom control, and exit.
- [ ] Borderless flag icon to the right of the "type · pts" label.
- [ ] Primary button sequence: Check answer → Next question → Finish. Enter does the same.
- [ ] Previous / Next, the Tools menu, and "Finish session".
- [ ] Annotation layer:
  - Toolbar: pen, eraser, highlighter, hand, size, colour, undo/redo, clear, close.
  - Shortcuts: Ctrl/⌘+Z, Ctrl/⌘+R, Delete, ?.
- [ ] Exit and unanswered-questions dialogs.

**S7b Diagnostic (12, 13)**

- [ ] No feedback and no black Next button.
- [ ] "Enter for next" at the bottom-left; Previous and Next at the bottom-right.
- [ ] Flag icon to the right of the label.
- [ ] Finish opens the "Are you sure you want to finish?" dialog, which shows the unanswered count. Buttons: "Keep working" (safe, green) and "Finish session" (danger).
- [ ] After finishing → S3.

**S8 Mock (15, 16)**

- [ ] Header: "Timed · scored" chip, countdown "hh:mm:ss / 02:30:00" with progress line, zoom, test date and session number.
- [ ] Left panel:
  - Collapsible question list by domain (answered mark, type, flag, points).
  - Tracking progress table (Left / Review / Total, plus "All").
- [ ] Outlined "Flag" / "Flagged" button. No feedback.
- [ ] M1–M4 domain tabs.
- [ ] Footer bar: Calculator, Compiler, UML tool; Previous, Next, Finish session.
- [ ] Tool panels:
  - Calculator: 4×5 keypad.
  - Compiler: Java/Python/C tabs, code editor, Output panel, Run.
  - UML: add a class, drag by its header, edit name and body, clear.
- [ ] Auto-submit when the timer reaches 0.
- [ ] Save progress locally and restore it on reload (with a "resumed" toast).
- [ ] Quit and submit dialogs.

**Targeted sessions** (started from Plan, Dashboard and Practice setup) use the Zen layout. When Practice setup has `timeLimitMin > 0`, show the Mock timer. When it has `check: 'end'`, give no feedback until S9.

### 5.8 S9: Session results (17, 36–39)

Follow `SCREEN_SPECS.md` § S9 exactly.

- [ ] One component for every entry point: live finish, Recent sessions, and Progress "Mock Exam scores". The layout must be identical whichever route opened it.
- [ ] Dotted-grid background. No progress bar and no zoom control in the header.
- [ ] Hero card, which doesn't wrap:
  - Score ring, the title "… complete", and correct/missed chips.
  - Primary button: "Review answers", otherwise "Next lesson", otherwise "Back to dashboard".
  - "Back to dashboard" text link.
  - **No Retry.**
- [ ] This session card:
  - Mock only: the estimated-score block first.
  - M1–M4 rows; domains not in the session go at the bottom, muted.
  - No Today's plan, streak or By domain bars.
- [ ] Questions card:
  - Filter: All / Correct / Wrong / Self-check, with counts.
  - Sort select.
  - Row cards; wrong rows show Your answer / Correct / Why.
  - 5 per page; changing the filter or sort resets to page 1.
  - No total row.

### 5.9 S10: Read-only question view (40)

- [ ] Reuse the TestSession shell with `readOnly`: the Zen or Mock layout, matching the session's mode.
- [ ] Answers shown checked; inputs can't be edited; flag does nothing.
- [ ] Hidden: Check, Tools, annotation, Exit, and the Mock footer tools.
- [ ] Header chip "Read-only · Qn of N".
- [ ] Previous / Next follow the results list's current filter and sort order.
- [ ] Exactly one "Back to results" button (floating in Zen, the footer finish button in Mock). Going back keeps the filter, sort and page.

### 5.10 S11: Library (30–32)

Follow `SCREEN_SPECS.md` § S11 and Std §6.16.

- [ ] Search row: search input and type select, plus the jump note.
- [ ] Domain file tabs: ring, name, and the "N sections" / "N matches" / "No matches" status line.
- [ ] Section rows with mastery bar and primary Practice button.
- [ ] Subtopic cards with a Questions toggle and an outline Practice button.
- [ ] Inline question list: number, preview, type badge, last result.
- [ ] Pure function `filterSyllabus(query, type)`, the auto-jump to another domain, and the open-state rules. Unit-test all three.
- [ ] Empty state with "Clear search".

### 5.11 S12: Practice setup (33–35)

Follow `SCREEN_SPECS.md` § S12 and Std §6.17.

- [ ] Back button restores the Library's state.
- [ ] Subtopic chips (at least 1 must stay selected).
- [ ] Type chips (multi-select, collapse to "All", disabled when the pool has none).
- [ ] Count grid (clamped to the pool), time limit grid, check-answers radio cards.
- [ ] Sticky footer summary and "Start practice" → TestSession with the full payload.

### 5.12 S13: Progress (18, 19)

- [ ] Score card: score, range, change chip, level meter with segment pop-ups, Biggest gain row.
- [ ] Analysis card file tabs:
  - **Score trend:** SVG line chart, focusable points, "Best" tag, pop-up; clicking a point opens S9.
  - **Knowledge map:** overall ring, domain columns, section tiles coloured by status with the "Next" marker and hover; selected detail row; legend.
  - **Study radar:** reuse the Dashboard component.
- [ ] Lower card tabs:
  - **By domain:** domain dropdown and section rows with change values.
  - **Mock Exam scores:** timeline, 3 per page, sort toggle. Rows open S9.
- [ ] New-user empty states.

### 5.13 S14: Account (20–24)

- [ ] Shell: back button, H1 and subtitle per tab; left vertical tab list ("Account"); content card.
- [ ] Profile:
  - Personal info: locked → Edit → Cancel / Save (busy, then a "Saved" flash).
  - Avatar and "Change photo"; email is read-only.
  - Security rows, "Sign out of all devices", danger "Delete account" (with a confirmation dialog).
- [ ] Study Goal: exam date and target level, each with its own lock/Edit/Save cycle.
- [ ] Settings:
  - Three notification switches.
  - Reminder time and day pills.
  - Dark mode switch, kept in sync with the profile menu's Night mode.
  - Export CSV / PDF.
  - Report a problem dialog: type pills, page select (no "Browse"), textarea (max 1000, counter, required), Cancel / Send report (busy), success toast.
- [ ] Privacy: three password fields with one shared eye toggle, the live rule checklist, and "Update password" (busy, then a result message).

## Phase 6: Cross-screen wiring

- [ ] **One shared data source** for mastery, sessions, scores and streaks, so Dashboard, Plan, Review, Progress, Library and Results always agree.
- [ ] **Navigation map:**
  - Log in → Onboarding → Roadmap → Dashboard.
  - Dashboard "Up next" → session.
  - Plan rows → session.
  - Review cards → Zen or Mock.
  - Recent sessions → Results.
  - Library Practice → Practice setup → session → Results.
  - Results → read-only view → Results.
  - Progress chart points and score rows → Results.
  - Profile menu → Account tabs.
  - Log out → Log in.
- [ ] **Session payload** from Practice setup: `{ domain, subtopicIds[], types[], count, timeLimitMin, check }`.
- [ ] **Mock allowance:** once per week, reset on Monday.

## Phase 7: Verification (required before you report done)

For **every** screen:

1. Compare it side by side with its screenshot and the prototype, at 1440px and 900px wide, in light and dark.
2. Tab through it with the keyboard: focus is visible, dialogs trap focus, and Esc closes popovers and dialogs.
3. Contrast is at least 4.5:1 for body text. Hit targets are at least 44px (36px only for the documented Library exception).
4. No layout shift when switching pages (scrollbar gutter reserved).

Then run these end-to-end scenarios:

- **New user:** register → onboarding steps 1–3 → diagnostic → finish with unanswered questions (dialog shows the count) → roadmap → dashboard shows the new-user empty states.
- **Zen:** answer, check, see feedback, use Enter for next, flag a question, finish → results → filter Wrong → open a question → Previous/Next stay within Wrong → Back keeps the filter and page.
- **Mock:** use the calculator, compiler and UML tools → let the timer expire → auto-submit → results with the estimated score → Review shows the Mock card as used.
- **Library:** search "agile" from M3 → jumps to M1 with the note → clear → back on M3 → section Practice → setup → 10 min and "At the end" → timer shows and no feedback until results.
- **Results consistency:** results from a live finish and from Recent sessions have an identical layout.
- **Account:** edit and save Profile; change the target level; toggle dark mode in Settings and check the profile menu's switch matches; submit a problem report; change the password with the rules checklist.

Add unit tests for: search filtering and auto-jump, practice pool and count clamping, results filter/sort/pagination, the timer, and form validation.

## Phase 8: Report back

Report:

- the files changed;
- the components reused versus created;
- the route map;
- any deviations from the spec, and why;
- remaining open items (see `README.md`).
