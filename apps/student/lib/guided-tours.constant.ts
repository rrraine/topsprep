import type { PbGuidedTourStep } from '@topsprep/ui';

/**
 * Per-screen guided tour copy. Originally transcribed verbatim from the design handoff's
 * prototype (`docs/handoff/Pebble v4.dc.html`, `const TOURS`); every screen is now wired to both a
 * manual trigger (the shell's "?" button) and an auto-play on that tab's first visit
 * (`useGuidedTour`). Target ids must exist as `id` attributes on the matching wrapper element on
 * each screen (Standards: "Steps per screen" table, `docs/handoff/SCREEN_SPECS.md` §G).
 * `plan`'s 3rd step diverges from that verbatim copy: the prototype's "Weekly focus" bar
 * (`p-focus`) was superseded by the "My plan" card (`p-my`) in design v4.1 — see
 * `apps/student/app/study-plan/_components/MyPlanCard.tsx`'s doc comment — so this step targets
 * `p-my` with copy describing that card instead of the removed bar.
 */
export const GUIDED_TOURS: Record<string, PbGuidedTourStep[]> = {
  dashboard: [
    {
      targetId: 'd-score',
      title: 'TOPCIT countdown',
      body: 'Days left until your TOPCIT exam date.',
    },
    {
      targetId: 'd-next',
      title: 'Up next',
      body: 'Pebble picks one session for today from your weak areas. Start it here or open the full plan.',
    },
    {
      targetId: 'd-weak',
      title: 'Focus area',
      body: 'Topics sorted weakest first. Switch to Study radar or Benchmark for other views.',
    },
    {
      targetId: 'd-week',
      title: 'Your week',
      body: "Today's lessons done, at a glance. Switch to Month or Goal for other views.",
    },
  ],
  plan: [
    {
      targetId: 'p-week',
      title: 'Pick a week',
      body: 'Move between weeks or open the calendar to jump to a date.',
    },
    {
      targetId: 'p-day',
      title: "Today's sessions",
      body: 'Each session explains why it was planned. Mark it done or start it right away.',
    },
    {
      targetId: 'p-my',
      title: 'My plan',
      body: 'Your study days, session length, and weekly target, with a 7-day schedule strip. Edit plan to change any of it.',
    },
  ],
  library: [
    {
      targetId: 'l-search',
      title: 'Search the bank',
      body: 'Search question text, section and subtopic names, or a number like 1.1.1-03. If the current domain has no matches, Pebble jumps to one that does.',
    },
    {
      targetId: 'l-type',
      title: 'Question type',
      body: 'Show one type of question. Counts and practice sets follow the filter.',
    },
    {
      targetId: 'l-syl',
      title: 'Domains',
      body: 'The four TOPCIT domains and your mastery of each. While searching, each shows its match count.',
    },
    {
      targetId: 'l-topics',
      title: 'Sections and subtopics',
      body: 'Open a section to see its subtopics. Practice any section or subtopic, or open its questions inline.',
    },
  ],
  review: [
    {
      targetId: 'r-zen',
      title: 'Zen Mode',
      body: 'Untimed questions from your weak areas, with an explanation after every answer.',
    },
    {
      targetId: 'r-mock',
      title: 'Mock Exam',
      body: 'A full timed run across all four domains that ends with an estimated score.',
    },
    {
      targetId: 'r-practical',
      title: 'Practical Playground',
      body: 'Draw a diagram or write code for a real scenario, then get it graded against a model answer.',
    },
    {
      targetId: 'r-simulation',
      title: 'TOPCIT Simulation Exam',
      body: 'A fixed TOPCIT-style paper scored in raw points. You choose when feedback appears and whether a timer runs.',
    },
    {
      targetId: 'r-recent',
      title: 'Recent sessions',
      body: 'Open any past Zen Mode, Practical Playground or Mock Exam session to see your answers and results.',
    },
  ],
  progress: [
    {
      targetId: 'g-head',
      title: 'Your estimated score',
      body: 'Your latest estimated TOPCIT score and level, from your most recent Mock Exam.',
    },
    {
      targetId: 'g-trend',
      title: 'Score trend',
      body: 'How your performance has moved over time. Switch to the knowledge map or radar for other views.',
    },
    {
      targetId: 'g-lower',
      title: 'Domains and Mock Exams',
      body: 'See section scores for each domain, or switch to your Mock Exam history.',
    },
  ],
};
