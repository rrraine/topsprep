# CLOSED_DECISIONS

Log of decisions the developer made when the agentic AI asked them to choose. See
`.claude/CLAUDE.md` ("Logging developer decisions").

## BACKEND

- **2026-10-29 — Pebble handoff implementation: test interface architecture.** Build one shared
  `QuestionRenderer` (question text, examples, answer types, feedback) plus two layouts — Zen
  (covers Zen, the diagnostic, targeted sessions and the read-only view) and Mock — instead of a
  single `TestSession` shell per `BUILD_SCREENS.md` §5.7. Chosen over a full single-shell rewrite
  to limit regression risk while still removing the duplication between
  `practice-zen/*`, `mock-exam/*` and the stand-alone diagnostic quiz.
- **2026-10-29 — Pebble handoff implementation: legacy screen removal.** Delete `/concepts`, the
  `/practice/zen/{mcq,short-answer,programming,diagramming}` demo pages (and their stub APIs/
  hooks), `/mission` and `/practice/coming-soon` as part of the handoff build-out — all are
  superseded by Library (S11) and the shared test interface, per `BUILD_SCREENS.md` Phase 0 rule
  6 and the `README.md` open-items list.

## API-ENDPOINTS

- **2026-10-29 — Pebble handoff implementation: route map.** Keep the student app's existing
  routes (`/practice`, `/practice/zen`, `/sessions/[id]/results`, `/profile`) rather than renaming
  to `SCREEN_SPECS.md`'s suggested paths (`/review`, `/session/zen`, `/session/:id/results`,
  `/account/:tab`). Only new route added: `/account/[tab]` for S14 (Profile/Study Goal/Settings/
  Privacy), since no existing route covers it. `/profile` redirects to `/account/profile`.
- **2026-10-29 — Pebble handoff implementation: screens with no backing data.** Several S5/S13/S14
  elements have no backend support yet (per-day study plan lessons, weekly focus, mock score
  history/range/trend, focus-area storage, notification prefs/reminder time, report-a-problem,
  delete account, CSV/PDF export). Decision: frontend only — ship these screens against typed mock
  data in `apps/student/lib/mock-data/`, each file flagged `// MOCK: backend endpoint not built
yet`, swappable for a real endpoint later without touching the component layer. No new Prisma
  migrations or NestJS endpoints in this pass.

## DATABASE
