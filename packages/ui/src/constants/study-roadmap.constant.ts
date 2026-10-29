import type { FocusAreaSummaryItem } from '../components/roadmap/FocusAreaSummaryList';
import type { StudySequenceItemData } from '../components/roadmap/StudySequenceList';

/**
 * Fully static mock results shown after the Pre-Assessment quiz. These numbers are NOT derived
 * from the student's actual quiz answers — this is a UI-only build, so the "AI-generated"
 * roadmap is a fixed mock payload matching the design reference (`screenshots/07-roadmap.jpg`).
 */
export const MOCK_OVERALL_READINESS_PERCENT = 50;
export const MOCK_LEVEL_LABEL = 'Level 3 · Competent';
export const MOCK_READINESS_DESCRIPTION =
  'You have a solid base. Closing the gaps in your priority areas first is the fastest way to reach your goal.';

export const DEFAULT_FOCUS_AREA_SUMMARY: FocusAreaSummaryItem[] = [
  { id: 'm1', code: 'M1', label: 'Software Development', percent: 62 },
  { id: 'm2', code: 'M2', label: 'Data Management', percent: 45 },
  { id: 'm3', code: 'M3', label: 'Systems Architecture & Information Security', percent: 38 },
  { id: 'm4', code: 'M4', label: 'IT Business', percent: 58 },
];

export const DEFAULT_STUDY_SEQUENCE: StudySequenceItemData[] = [
  {
    id: 'network-fundamentals',
    title: 'Network Fundamentals',
    subtitle: 'Systems Architecture & Information Security',
    tag: 'Start Here',
  },
  {
    id: 'tcpip-protocols',
    title: 'TCP/IP & Protocols',
    subtitle: 'Systems Architecture & Information Security',
    tag: 'Priority',
  },
  {
    id: 'network-security-basics',
    title: 'Network Security Basics',
    subtitle: 'Systems Architecture & Information Security',
    tag: 'Priority',
  },
  {
    id: 'data-modeling-principles',
    title: 'Data Modeling Principles',
    subtitle: 'Data Management',
    tag: 'Priority',
  },
  { id: 'sql-fundamentals', title: 'SQL Fundamentals', subtitle: 'Data Management' },
  {
    id: 'it-project-management',
    title: 'IT Project Management',
    subtitle: 'IT Business',
  },
  {
    id: 'software-testing-basics',
    title: 'Software Testing Basics',
    subtitle: 'Software Development',
  },
];

export const MOCK_RECOMMENDED_NEXT_ACTION =
  'Begin with Network Fundamentals to address your weakest area first.';
