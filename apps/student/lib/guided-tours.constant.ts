import type { PbGuidedTourStep } from '@topsprep/ui';

/**
 * Per-screen guided tour copy, transcribed verbatim from the design handoff's prototype
 * (`docs/design_handoff_pebble_full/Pebble v4.dc.html`, `const TOURS`). Target ids must exist as
 * `id` attributes on the matching wrapper element on each screen before that screen's tour can be
 * wired up (Standards: "Steps per screen" table, `docs/design_handoff_pebble_full/SCREEN_SPECS.md`
 * §G). Only `dashboard` is currently wired to a trigger (`apps/student/app/dashboard/page.tsx`) —
 * the rest are kept here, ready to wire, so their copy doesn't need re-deriving from the handoff
 * when Plan/Library/Review/Progress get their own tours.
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
      body: 'Subtopics sorted weakest first. Switch to Study radar or Benchmark for other views.',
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
      targetId: 'p-focus',
      title: 'Weekly focus',
      body: "How this week's minutes are split across domains, weighted toward your weak areas.",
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
      targetId: 'r-recent',
      title: 'Recent sessions',
      body: 'Open any past Zen Mode or Mock Exam session to see your answers and results.',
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
