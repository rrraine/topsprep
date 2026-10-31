# Prompt for Claude Code

Paste this into Claude Code from the root of your existing project, after copying this folder into it (e.g. `./design_handoff_pebble_full`).

---

I'm adding the Pebble app screens to this codebase. The design is in `docs/handoff`.

1. Read `handoff/README.md`, then `BUILD_SCREENS.md`, then `SCREEN_SPECS.md` and `docs/UI Design Standards.md`. Also read `CLAUDE.md` in that folder and apply its rules.
2. `Pebble v4.dc.html` (with `support.js`) is a design reference prototype, not production code. Open it in a browser to check behaviour. Recreate it in this codebase's framework, router, state and styling approach. Do not copy its code.
3. Where specs and screenshots disagree, follow the specs (the "v4.1 changes" in README are newer than the screenshots).
4. Start with Phase 1 of BUILD_SCREENS.md: inspect this codebase and write a plan (files to change, components to reuse, token mapping, route map). Show me the plan and wait for my approval before writing code.
5. Then build in the phase order from BUILD_SCREENS.md, one screen at a time, ticking its checklist. Ask before changing existing data models or APIs, deleting screens, or adding dependencies. Some screens are already implemented and only need minor tweaking provide your plan for the one screen before proceeding.
6. Do not build: the old Browse screen, the old past-session page, or the legacy isPractice quiz.
7.
