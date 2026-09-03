export { Button } from './components/Button';
export type { ButtonProps } from './components/Button';

export { SignInScreen } from './components/auth/SignInScreen';
export type {
  SignInScreenProps,
  SignInFeatureItem,
  SignInCredentials,
  SignUpDetails,
} from './components/auth/SignInScreen';

export { OnboardingWizard } from './components/onboarding/OnboardingWizard';
export type {
  OnboardingWizardProps,
  OnboardingOutcome,
} from './components/onboarding/OnboardingWizard';
export type { ExamDateOption } from './components/onboarding/steps/ExamDateStep';
export type { GoalLevelOption } from './components/onboarding/steps/GoalLevelStep';
export type { PreTestModule } from './components/onboarding/steps/StartingPointStep';
export type { FocusAreaOption } from './components/onboarding/steps/FocusAreaStep';

export { PreAssessmentQuiz } from './components/pre-assessment/PreAssessmentQuiz';
export type {
  PreAssessmentQuizProps,
  PreAssessmentAnswers,
} from './components/pre-assessment/PreAssessmentQuiz';
export type {
  PreAssessmentQuestion,
  PreAssessmentQuestionOption,
} from './components/pre-assessment/PreAssessmentQuestionCard';

export { StudyRoadmapScreen } from './components/roadmap/StudyRoadmapScreen';
export type { StudyRoadmapScreenProps } from './components/roadmap/StudyRoadmapScreen';
export type {
  FocusAreaSummaryItem,
  FocusAreaStatus,
} from './components/roadmap/FocusAreaSummaryList';
export type {
  StudySequenceItemData,
  StudySequenceTag,
} from './components/roadmap/StudySequenceList';

export { DEFAULT_PRE_ASSESSMENT_QUESTIONS } from './constants/pre-assessment.constant';
export { DEFAULT_FOCUS_AREA_OPTIONS } from './constants/focus-area.constant';
export {
  DEFAULT_FOCUS_AREA_SUMMARY,
  DEFAULT_STUDY_SEQUENCE,
} from './constants/study-roadmap.constant';

export { AppSidebar } from './components/nav/AppSidebar';
export type { AppSidebarProps, AppSidebarRole } from './components/nav/AppSidebar';
export type { SidebarNavGroupData } from './components/nav/SidebarNavGroup';
export type { SidebarNavItemData } from './components/nav/SidebarNavItem';
export type { SidebarUserFooterData } from './components/nav/SidebarUserFooter';
export { DEFAULT_STUDENT_NAV_GROUPS, DEFAULT_ADMIN_NAV_GROUPS } from './constants/nav.constant';

export { BellIcon } from './components/icons/BellIcon';

export { DashboardCard } from './components/dashboard/DashboardCard';
export type { DashboardCardProps } from './components/dashboard/DashboardCard';
export { DashboardStatCard } from './components/dashboard/DashboardStatCard';
export type { DashboardStatCardProps } from './components/dashboard/DashboardStatCard';
export { DashboardMiniStatCard } from './components/dashboard/DashboardMiniStatCard';
export type { DashboardMiniStatCardProps } from './components/dashboard/DashboardMiniStatCard';
export { DashboardLineChart } from './components/dashboard/DashboardLineChart';
export type { DashboardLineChartProps } from './components/dashboard/DashboardLineChart';
export { DashboardBarChart } from './components/dashboard/DashboardBarChart';
export type { DashboardBarChartProps } from './components/dashboard/DashboardBarChart';
export { DashboardContentDistribution } from './components/dashboard/DashboardContentDistribution';
export type { DashboardContentDistributionProps } from './components/dashboard/DashboardContentDistribution';
export { DashboardRecentActivity } from './components/dashboard/DashboardRecentActivity';
export type { DashboardRecentActivityProps } from './components/dashboard/DashboardRecentActivity';
export { DashboardEmptyState } from './components/dashboard/DashboardEmptyState';
export type { DashboardEmptyStateProps } from './components/dashboard/DashboardEmptyState';
export { DashboardSkeleton } from './components/dashboard/DashboardSkeleton';
export type { DashboardSkeletonProps } from './components/dashboard/DashboardSkeleton';
