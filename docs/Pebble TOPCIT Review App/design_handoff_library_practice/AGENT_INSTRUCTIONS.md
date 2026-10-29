# Instructions for AI coding agents

You are implementing Pebble's **Library**, **Practice setup** and **Session results** screens in a real codebase. This folder is your full specification. Follow these steps in order.

## 0. Ground rules

- `Pebble v4.dc.html` is a **reference prototype, not source to port**. Do not copy its runtime (`support.js`, `DCLogic`, `{{ }}` templates, `<sc-if>`/`<sc-for>`) into the product. Rebuild everything with the target codebase's own framework, component library, router and state management.
- **Order of precedence when sources conflict:** 1) `README.md`, 2) `docs/UI Design Standards.md`, 3) the prototype's behaviour, 4) your own judgment. Never invent colours, sizes or copy that aren't in these files.
- **Copy is final.** Use every label, empty state and hint exactly as written, including the middle dots (·), arrows (→ ↑ ↓) and curly quotes.
- **Hard design rules (from the project's CLAUDE.md):**
  - Never use pure `#FFFFFF`. Surfaces are `#F9F9F7` → `#F3F3F1` → `#EEEEEC`.
  - Standard black is `#353535`; hover on black buttons is `#474747`.
  - Clickable cards on hover: the border darkens to `#353535`, the background deepens one step, with a `0.2s` transition on `background` and `border-color`.
    - Green cards: `#EEF8F0` → `#DDF7E7` (resting border `#CDE8D2`).
    - Off-white cards: `#F9F9F7` → `#F3F3F1` (resting border `#EAEAEA`).

## 1. Explore the target codebase first

1. Find the existing design tokens (CSS variables, a Tailwind config, a theme object). Map every `--pb-*` token in the README's token table to the codebase's equivalent. If one is missing, add it under the same name with both its light and dark values. Don't hard-code hex values inside components.
2. Find the existing primitives: Button, Chip/Toggle, Select, Input, Card, Tabs, Pagination, Radio. Reuse them, and add variants where the spec differs, rather than building one-offs.
3. Find the existing session engine, meaning the Zen / Mock exam screens. Practice setup and Results must plug into it; they must not duplicate it.
4. Check how routes are defined. Planned routes:
   - `/library`, with optional query `?q=&type=&domain=`
   - `/practice/setup`, with `domain`, `section` and `subtopics` passed as state or query
   - `/sessions/:id/results`
   - `/sessions/:id/results/q/:index`, the read-only view

## 2. Data contracts (implement these before any UI)

```ts
type QType = 'mc' | 'short' | 'desc' | 'perf'; // labels: Multiple choice · Short answer · Descriptive · Performance
type Domain = { code: 'M1' | 'M2' | 'M3' | 'M4'; name: string; pct: number; sections: Section[] };
type Section = { num: string /* "1.1" */; name: string; pct: number | null; subtopics: Subtopic[] };
type Subtopic = { num: string /* "1.1.1" */; name: string; desc: string; questions: Question[] };
type Question = {
  num: string /* "1.1.1-03" */;
  type: QType;
  text: string;
  lastResult: 'none' | 'correct' | 'wrong';
};

type PracticeConfig = {
  domain: string;
  subtopicIds: string[];
  types: QType[] /* [] = all */;
  count: number;
  timeLimitMin: 0 | 5 | 10 | 20 | 30 | 60;
  check: 'each' | 'end';
};

type SessionResult = {
  id: string;
  title: string;
  mode: 'zen' | 'mock' | 'targeted';
  items: {
    index: number;
    questionId: string;
    type: QType;
    domain: string;
    status: 'right' | 'wrong' | 'self';
    points: number;
    maxPoints: number;
    yourAnswer: string;
    correctAnswer: string;
    why: string;
  }[];
  domainDeltas: { code: string; from: number; to: number; inSession: boolean }[];
  mockEstimate?: { score: number; low: number; high: number; level: number; prevDelta: number };
};
```

- `status` is `'self'` for Descriptive and Performance questions. They score nothing until self-grading exists, which is not in scope.
- `why` is the **first sentence** of the question's explanation.
- **Past sessions must load stored answers.** The prototype generates fake answers; don't copy that behaviour.

## 3. Build order (each step should be shippable on its own)

1. **Library: static.** Header, search row, M1–M4 folder tabs, and the panel with section rows, subtopic cards and inline question lists.
2. **Library: behaviour.** Search matching and highlighting, the type filter, automatic tab switching with the jump note, the empty state, and what stays open per domain. Follow the Search and Browsing rules in the README to the letter.
3. **Practice setup.** All five groups, their disabled-state rules, the sticky footer, and building `PracticeConfig`. Make Start practice call the session engine with it.
4. **Session engine wiring.** `timeLimitMin > 0` shows the Mock timer bar; `check: 'end'` holds back feedback until the results page.
5. **Results.** Hero card, This session card, Questions card (filter, sort, wrong-answer detail, 5 per page).
6. **Read-only view.** Reuse the Zen and Mock question screens with a `readOnly` prop. **Do not fork them.** Navigation follows the current filtered and sorted list.
7. **Entry from Recent sessions.** It must render the exact same Results screen; there must be no separate past-session layout.

## 4. Behaviour checklist (verify each item before you finish)

**Library**

- [ ] Search matches question text, section and subtopic names, and question numbers, ignoring case.
- [ ] A section or subtopic name match includes all of its questions.
- [ ] If the current tab has 0 matches, the view switches to the first tab with matches and shows "No matches in M1 · showing M4". Clicking a tab clears the note. Clearing the search returns to the tab the user was on before.
- [ ] While a keyword is active, sections and question lists with matches open automatically, and everything without matches is hidden.
- [ ] The type filter alone changes only the counts.
- [ ] Tabs with no matches drop to 0.55 opacity and stay clickable.
- [ ] The Practice button labels become "Practice N" while a filter is on, and are disabled at 0.

**Practice setup**

- [ ] Coming from a section pre-selects all of its subtopics; coming from a subtopic pre-selects only that one.
- [ ] The last subtopic can't be deselected; trying shows "Keep at least one subtopic in the queue."
- [ ] Picking any type turns off All types, and picking all four (or none) switches back to All. Types with no questions in the selected subtopics are disabled.
- [ ] Question counts larger than the pool are disabled; when the selected count is larger than the pool, "All (N)" becomes selected.
- [ ] Start practice is disabled when the pool is 0.

**Results**

- [ ] The primary button is "Review answers" if anything was missed, otherwise "Next lesson", otherwise "Back to dashboard".
- [ ] There is no Retry button, no total row, no All/Missed tabs, no Today's plan, no streak and no By domain bars.
- [ ] Domains not in the session go last, muted, with "Not in this session".
- [ ] Changing the filter or sort resets to page 1. Pagination is hidden when there's one page.
- [ ] The read-only view makes all inputs inert, hides tools, annotation and exit, shows "Read-only · Qn of N", and its Back to results keeps the filter, sort and page.
- [ ] Opening a session from Recent sessions and finishing one directly produce pixel-identical layouts. The hero card must not wrap or reflow with title length.

**Global**

- [ ] The dark theme works through tokens only.
- [ ] `prefers-reduced-motion` disables the tab fade and ring animation.
- [ ] Hit targets are at least 44px, except the documented 36px subtopic buttons.
- [ ] ARIA as listed in the README: tablist/tab, aria-expanded, aria-pressed, radiogroup.

## 5. How to check fidelity

- Open `Pebble v4.dc.html` in a browser, with `support.js` next to it, and compare it side by side with your build at the same width. Select **Library** in the sidebar. To reach Results, finish any Zen session, or click a Recent sessions card in Review.
- Match spacing, radii and type sizes to the README values, not to what you measure on screen.
- Take screenshots of your build for all three screens, plus the read-only view in both Zen and Mock, and compare them.

## 6. Do not

- Port the prototype's template syntax, inline-style approach or generated sample data.
- Build the old Browse/Questions screen; it's still in the prototype but unreachable.
- Use orange or any accent colour for selected states. Setup selections use the ink fill, as a documented exception.
- Add features that aren't specified: self-grading, time stats, grouping by subtopic. These were discussed but not approved.

## 7. When you're unsure

Leave a `TODO(design):` comment that cites the README section, implement the most conservative reading, and list every such item in your PR description.
