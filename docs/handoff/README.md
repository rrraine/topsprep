# Pebble: full design handoff (all screens)

Pebble is a TOPCIT exam reviewer. This package contains everything needed to rebuild **every screen** in a real codebase.

> **AI agents:** start with **`BUILD_SCREENS.md`**. It covers the build order, components, per-screen checklists and verification.

## Files

- `CLAUDE_CODE_PROMPT.md`: the prompt to paste into Claude Code.
- `BUILD_SCREENS.md`: step-by-step build instructions for all screens.
- `SCREEN_SPECS.md`: per-screen specifications (layout, copy, states, behaviour) for S1–S14 and the app shell.
- `docs/UI Design Standards.md`: tokens (light and dark), type, spacing, components (Std §6.1–6.18), naming, accessibility.
- `CLAUDE.md`: core design rules (ink #353535, no pure white, card hover).
- `screenshots/`: 40 reference captures, viewport crops at about 900px wide. Long pages show only their top.
  - Log in, register and onboarding: 01–07
  - Dashboard and Study plan: 08–10, 28
  - Review: 11
  - Test interfaces: 12–16, 29
  - Results and read-only view: 17, 36–40
  - Progress: 18–19
  - Account: 20–24
  - App shell: 25–27
  - Library and Practice setup: 30–35
- `Pebble v4.dc.html` with `support.js`: the interactive prototype. Open it in a browser. It is a reference, not production code.
- `assets/`: logo, illustrations (light and dark variants), fonts.

## v4.1 changes (these override the screenshots)

The prototype and specs include these updates; the screenshots in `screenshots/` and `screenshots_current/` pre-date them, so trust the specs and the prototype where they differ.

- **Dashboard:** new **Goal** tab beside Month (target vs current score, weekly commitment, +42 score change). SCREEN_SPECS S4.
- **Library:** domain tabs show "33% completed" only. The active tab has a separate vertically centred play button (circle border on hover) that starts that domain's practice exam. SCREEN_SPECS S11.
- **Results:** card 2 is now "Your estimated TOPCIT score" (Level badge, score, range, progress to next level, competency changes with previous/current bars). Questions list: no sort toggle, domain line above the question, one-line "Your answer · Correct" without colour highlights, no "Why". SCREEN_SPECS S9.
- **Dark mode:** green family is now sage `#C5D8C5` with dark-green content on sage surfaces. SCREEN_SPECS Tokens and Std (end of file).

## Fidelity

High-fidelity. Recreate it pixel-accurately using the codebase's own components and patterns. All data is sample data.

## Open items

- **Real data:** syllabus, question bank, stored answers for past sessions, and the real "Next lesson" source.
- **Self-check grading** for Descriptive and Performance answers is not designed yet.
- **Practice setup sessions:** the time limit and "check at the end" are specified but not built in the prototype.
- **Progress → Mock Exam scores** must open the new results page; the prototype still opens the old one.
- **Naming:** test screens still label the last question type "Critical thinking"; use "Performance". The Report-a-problem page list includes "Browse"; drop it.
- **Mobile layouts** below 640px are only covered by the general rules in Std §4.5. There are no dedicated mobile designs.
- **Loading and error states** for network calls are not designed. Use the codebase's standard patterns.
- **Accessibility:** screen-reader testing on real assistive technology is still needed.
