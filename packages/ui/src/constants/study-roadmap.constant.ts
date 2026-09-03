import type { FocusAreaSummaryItem } from '../components/roadmap/FocusAreaSummaryList';
import type { StudySequenceItemData } from '../components/roadmap/StudySequenceList';

/**
 * Fully static mock results shown after the Pre-Assessment quiz. These numbers are NOT derived
 * from the student's actual quiz answers — this is a UI-only build, so the "AI-generated"
 * roadmap is a fixed mock payload matching the design reference.
 */
export const MOCK_OVERALL_READINESS_PERCENT = 49;
export const MOCK_READINESS_LABEL = 'Moderate';
export const MOCK_READINESS_DESCRIPTION =
  "You're on your way. Focus on weak areas to improve your score.";
export const MOCK_PROGRESS_TO_LEVEL_LABEL = 'Progress to Level 2';
export const MOCK_PROGRESS_TO_LEVEL_CURRENT = 49;
export const MOCK_PROGRESS_TO_LEVEL_TARGET = 100;

export const DEFAULT_FOCUS_AREA_SUMMARY: FocusAreaSummaryItem[] = [
  { id: 'network-security', label: 'Network & Security', status: 'Weak' },
  { id: 'project-management', label: 'Project Management', status: 'Weak' },
  { id: 'data-ai', label: 'Data & AI', status: 'Developing' },
  { id: 'it-management', label: 'IT Management', status: 'Developing' },
];

export const DEFAULT_STUDY_SEQUENCE: StudySequenceItemData[] = [
  {
    id: 'network-fundamentals',
    title: 'Network Fundamentals',
    subtitle: 'Network & Security',
    tag: 'Start Here',
  },
  {
    id: 'tcpip-protocols',
    title: 'TCP/IP & Protocols',
    subtitle: 'Network & Security',
    tag: 'Priority',
  },
  {
    id: 'network-security-basics',
    title: 'Network Security Basics',
    subtitle: 'Network & Security',
    tag: 'Priority',
  },
  {
    id: 'project-management-principles',
    title: 'Project Management Principles',
    subtitle: 'Project Management',
    tag: 'Priority',
  },
  { id: 'agile-scrum-methods', title: 'Agile & Scrum Methods', subtitle: 'Project Management' },
  {
    id: 'machine-learning-foundations',
    title: 'Machine Learning Foundations',
    subtitle: 'Data & AI',
  },
  {
    id: 'data-analysis-visualization',
    title: 'Data Analysis & Visualization',
    subtitle: 'Data & AI',
  },
  { id: 'database-design', title: 'Database Design', subtitle: 'IT Management' },
];

export const MOCK_RECOMMENDED_NEXT_ACTION =
  'Begin with Network Fundamentals to address your weakest area first.';
