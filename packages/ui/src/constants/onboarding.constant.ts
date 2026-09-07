import { TOPCIT_GOAL_LEVEL_LABELS } from '@topsprep/types';
import type { ExamDateOption } from '../components/onboarding/steps/ExamDateStep';
import type { GoalLevelOption } from '../components/onboarding/steps/GoalLevelStep';
import type { PreTestModule } from '../components/onboarding/steps/StartingPointStep';

export const DEFAULT_EXAM_DATE_OPTIONS: ExamDateOption[] = [
  {
    id: 'oct-10-2026',
    month: 'OCT',
    day: '10',
    label: 'October 10, 2026',
    sublabel: '26th Regular Evaluation',
    status: 'Registration Open',
    isoDate: '2026-10-10',
  },
  {
    id: 'may-8-2027',
    month: 'MAY',
    day: '8',
    label: 'May 8, 2027',
    sublabel: '27th Regular Evaluation',
    status: 'Upcoming',
    isoDate: '2027-05-08',
  },
  {
    id: 'oct-9-2027',
    month: 'OCT',
    day: '9',
    label: 'October 9, 2027',
    sublabel: '28th Regular Evaluation',
    status: 'Upcoming',
    isoDate: '2027-10-09',
  },
];

export const DEFAULT_GOAL_LEVEL_OPTIONS: GoalLevelOption[] = [
  {
    id: 'level-5',
    level: 5,
    name: TOPCIT_GOAL_LEVEL_LABELS[5],
    pointsRange: '850 – 1,000 pts',
    description: 'Expert-level mastery across all TOPCIT competency domains.',
  },
  {
    id: 'level-4',
    level: 4,
    name: TOPCIT_GOAL_LEVEL_LABELS[4],
    pointsRange: '650 – 849 pts',
    description: 'Strong understanding with minor gaps in advanced topics.',
  },
  {
    id: 'level-3',
    level: 3,
    name: TOPCIT_GOAL_LEVEL_LABELS[3],
    pointsRange: '400 – 649 pts',
    description: 'Solid foundational knowledge across most areas.',
    tag: 'Common goal',
  },
  {
    id: 'level-2',
    level: 2,
    name: TOPCIT_GOAL_LEVEL_LABELS[2],
    pointsRange: '150 – 399 pts',
    description: 'Basic understanding with significant room for growth.',
  },
  {
    id: 'level-1',
    level: 1,
    name: TOPCIT_GOAL_LEVEL_LABELS[1],
    pointsRange: '0 – 149 pts',
    description: 'Early stage — a great baseline to build from.',
  },
];

export const DEFAULT_PRE_TEST_MODULES: PreTestModule[] = [
  { id: 'm1', label: 'M1 · Software Dev', color: 'pink' },
  { id: 'm2', label: 'M2 · Data Mgmt', color: 'green' },
  { id: 'm3', label: 'M3 · Systems & Security', color: 'blue' },
  { id: 'm4', label: 'M4 · IT Business', color: 'amber' },
];
