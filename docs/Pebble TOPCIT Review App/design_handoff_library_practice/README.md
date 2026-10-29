# Handoff: Library + Practice setup + Session results

## Overview

The Library is Pebble's TOPCIT question bank, organized by syllabus: **Domain (M1–M4) → Section → Subtopic → Question**. Example: M1 Software Development → 1.1 Software Fundamentals (one of 7 M1 sections) → 1.1.1 Intro to Software Engineering (one of 2 subtopics). Users can search, filter by question type, browse questions inline, and start a practice session from any section or subtopic. Practice opens a **Practice setup** page where they customize the session before starting. After any session, or when opening a past session from Review, the **Session results** page (Screen 3) summarizes it and lets the user step through their answers read-only.

> **AI agents:** read `AGENT_INSTRUCTIONS.md` first. It has the build order, data contracts and acceptance checklist.

## About the design files

`Pebble v4.dc.html` is a **design reference built in HTML**. It's a working prototype that shows the intended look and behavior, not production code. Rebuild it in the target codebase (React, Vue, native, etc.) using that codebase's patterns. If there's no codebase yet, choose a suitable framework. To view it, open the file in a browser with `support.js` beside it and choose **Library** in the sidebar.

## Fidelity

**High-fidelity.** Colors, type, spacing, radii and interactions are final. Recreate them pixel-accurately.

---

## Screen 1 — Library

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
   - **Tab content** (column, gap 6px)
     - **Row 1:** the code on the left (12px/700; ink when active, muted when inactive). On the right, an 18px mastery ring with the % (12px/700, tabular numbers).
       - Ring: r 7.5, stroke 3, track `--pb-surface-3`, dasharray = pct × 47.12. The colour follows the mastery scale (see Tokens).
     - **Row 2:** the full domain name, 13px, line-height 1.3, clamped to 2 lines. Weight 700 when active, 500 when inactive.
     - **Row 3** (min height 20px), one of:
       - "7 sections": 11px/500 muted. Shown when no search or filter is on.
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

## Screen 2 — Practice setup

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

## Screen 3 — Session results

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

**2. This session card** (radius 20px, padding 20px 22px, gap 14px)

- **Heading:** H2 "This session", 15px / 700.
- **Mock only:** the estimated-score block comes first: "Estimated TOPCIT score", 612 / 1000 at 40px / 700, "Likely range 590–635", a "↑ 48 vs Mock Session #5" chip, the level meter with a "Level 4" marker, "188 pts to Level 5", and a "View in Progress →" link. It's followed by a `divider`.
- **Domain rows** (M1–M4):
  - Each row has a 36px tile (radius 12px) with the domain code, the domain name (13px / 700), "Mastery 31% → 34%" (12px muted), and on the right the change value: "↑ 3%" in `green-700`, "↓ 2%" in `red-700`.
  - Domains with no questions in this session move to the bottom, with a `surface-2` tile, muted name, "Mastery 31%", and the value "Not in this session" (muted).
- The card has no By domain bars, Today's plan, or study streak.

**3. Questions card** (radius 20px, padding 20px 22px)

- **Header row:** H2 "Questions" on the left. On the right:
  - A segmented filter: a pill track with 1px `border`, 3px padding and 2px gap. Options are All · Correct · Wrong · Self-check, each 32px tall, 12px / 600 with an 11px / 700 muted count. The active option has a `surface-3` fill and 700 weight. An option with 0 questions is disabled (`faint` text).
  - A sort select: 38px pill, 12px / 600, "Question order" or "Question type". Type order is Multiple choice, Short answer, Descriptive, Performance.
- **Rows** (column, gap 8px):
  - Each row is a card: 1px `border`, radius 14px, padding 10px 12px. Hover: `surface-2` background and ink border.
  - Top line is a grid of `36px | 1fr | auto | 14px`:
    - Number tile (36px, radius 10px). Correct: `green-100` / `green-700`. Wrong: `red-50` / `red-700`. Self-check: `surface-3` / ink.
    - Question text (13px / 600, ellipsis) with "M1 Software Dev · Multiple choice" underneath (11px muted).
    - Points: "5 / 5 pts" in `green-700`, "0 / 5 pts" in `red-700`, or "Self-check" in muted.
    - Chevron.
  - **Wrong rows only** get a detail block underneath: 48px left indent, `divider` top border, a grid of `96px | 1fr`, 12px text with line-height 1.5:
    - **Your answer** (`red-700`): the chosen option, the typed blanks, or "No answer".
    - **Correct** (`green-700`): the right option, or the answer keys labelled Ⓐ Ⓑ Ⓒ.
    - **Why** (ink): the first sentence of the explanation.
  - **Empty filter:** "No missed questions. Nice work." for Wrong, otherwise "No questions here."
- **Pagination:** 5 rows per page, following standards §6.10. On the left, "1–5 of 14" (12px muted). On the right, 32px prev and next buttons with 32px page pills; the current page has a 1.5px ink ring. Hidden when there's only one page. Changing the filter or sort resets to page 1.
- There's no total row and no All/Missed tabs.

**4. Read-only question view**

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

---

## Interactions & behavior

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

## Design tokens

| Token              | Light   | Dark    |
| ------------------ | ------- | ------- |
| --pb-surface       | #F9F9F7 | #1B1B1A |
| --pb-surface-2     | #F3F3F1 | #232322 |
| --pb-surface-3     | #EEEEEC | #2B2B2A |
| --pb-border        | #EAEAEA | #333332 |
| --pb-border-strong | #DCDCDC | #444443 |
| --pb-divider       | #F0F0F0 | #2A2A29 |
| --pb-ink           | #353535 | #ECECEA |
| --pb-ink-hover     | #474747 | #D4D4D2 |
| --pb-muted         | #696969 | #A6A6A4 |
| --pb-faint         | #A3A3A3 | #8A8A88 |
| --pb-green-700     | #137A3C | #6CC487 |
| --pb-green-500     | #6CC487 | #4DAE6C |
| --pb-green-300     | #A8D5B0 | #3F7A52 |
| --pb-green-100     | #DDF7E7 | #264430 |
| --pb-red-600       | #D3253F | #F0707F |
| --pb-red-300       | #E0848F | #A8505C |

- **Rules:** never use pure #FFFFFF. Base surface is #F9F9F7, stepping to #F3F3F1, then #EEEEEC.
- **Mastery scale:** below 55% (the weak threshold) → `--pb-red-300`. 55–74% → `--pb-green-300`. 75% and above → `--pb-green-500`. Not practised → `--pb-border-strong`.
- **Type:**
  - Font: Inter 400/500/600/700, falling back to system-ui.
  - Sizes: 30 / 15 / 14 / 13 / 12 / 11px.
  - Sour Gummy is used only for the logo wordmark (`assets/fonts`).
- **Radii:** pill 999px; cards 22px (panel, setup card), 16px (tabs, subtopic cards, check cards), 12px (grid cells, question rows), 3px (highlight).
- **Spacing:** 4 / 6 / 8 / 10 / 12 / 16 / 24 / 26 / 30px.
- **Shadow:** only the sticky footer bar has one: `0 12px 32px rgba(0,0,0,.08)`.

## Assets

All icons (search, clear, chevron, play, check, back) are inline SVGs with a 24px viewBox using `currentColor`. Copy them from the prototype or use your icon library's equivalents. The fonts and illustrations are in `assets/`.

## Files

- `AGENT_INSTRUCTIONS.md`: step-by-step implementation guide and checklist for AI coding agents.
- `Pebble v4.dc.html`: the prototype. Library markup is in the `isLibrary` block, setup in the `isPset` block. The logic is in `libFilter`, `libApply`, `libVals`, `openPset` and `psVals`; the syllabus data is `LIB_SYL`.
- `support.js`: the runtime the prototype needs to open in a browser.
- `docs/UI Design Standards.md`: global tokens and component specs.
- `CLAUDE.md`: core project rules.
- `assets/`: fonts, icons, illustrations.

## Open items

- Results: load real stored answers for past sessions (the prototype generates them). Self-check grading for Descriptive and Performance questions is not designed yet.
- Wire Start practice to real session modes (time limit, check at the end).
- The old Browse/Questions screen is still in the prototype but unreachable. Don't build it.
- Real syllabus and question bank.
