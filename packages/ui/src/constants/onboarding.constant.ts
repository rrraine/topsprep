import { TOPCIT_GOAL_LEVEL_LABELS, type TopcitGoalLevel } from '@topsprep/types';
import type { ExamDateOption } from '../components/onboarding/steps/ExamDateStep';
import type { GoalLevelOption } from '../components/onboarding/steps/GoalLevelStep';

/** `TOPCIT_GOAL_LEVEL_LABELS` is `"Level N — Name"` — right for the TOPCIT Countdown card, but
 * the onboarding/Study Goal level cards show the number in their own "LVL n" tile
 * (`screenshots/04-onboarding-2-target-level.jpg`, `Pebble v4.dc.html`'s `OB_LEVELS`), so
 * repeating it in the title would be redundant. Derives the bare name instead of hardcoding a
 * second copy that could drift from the shared label. */
function goalLevelName(level: TopcitGoalLevel): string {
  return TOPCIT_GOAL_LEVEL_LABELS[level].split('—')[1]?.trim() ?? TOPCIT_GOAL_LEVEL_LABELS[level];
}

/** Official TOPCIT exam dates offered in onboarding and Study Goal. Hard-coded and updated by hand
 * when a new date is announced; dates that have passed are hidden automatically
 * (`upcomingExamDates`). Students can still enter any other date via "Pick another date". */
export const DEFAULT_EXAM_DATE_OPTIONS: ExamDateOption[] = [
  {
    id: 'nov-26-2026',
    month: 'NOV',
    day: '26',
    label: 'Nov 26, 2026',
    sublabel: 'Next official TOPCIT exam',
    status: 'Upcoming',
    isoDate: '2026-11-26',
  },
];

export const DEFAULT_GOAL_LEVEL_OPTIONS: GoalLevelOption[] = [
  {
    id: 'level-5',
    level: 5,
    name: goalLevelName(5),
    pointsRange: '850 – 1,000 pts',
    description: 'Expert-level mastery across all TOPCIT competency domains.',
  },
  {
    id: 'level-4',
    level: 4,
    name: goalLevelName(4),
    pointsRange: '650 – 849 pts',
    description: 'Strong understanding with minor gaps in advanced topics.',
  },
  {
    id: 'level-3',
    level: 3,
    name: goalLevelName(3),
    pointsRange: '400 – 649 pts',
    description: 'Solid foundational knowledge across most areas.',
    tag: 'Common goal',
  },
  {
    id: 'level-2',
    level: 2,
    name: goalLevelName(2),
    pointsRange: '150 – 399 pts',
    description: 'Basic understanding with significant room for growth.',
  },
  {
    id: 'level-1',
    level: 1,
    name: goalLevelName(1),
    pointsRange: '0 – 149 pts',
    description: 'Early stage — a great baseline to build from.',
  },
];
