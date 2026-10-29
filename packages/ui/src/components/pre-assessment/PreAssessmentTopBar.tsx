import { PbBrandMark } from '../pebble/PbBrand';

export interface PreAssessmentTopBarProps {
  logoLabel: string;
  /** Breadcrumb page name shown after the logo, e.g. "Pre-Assessment". */
  pageLabel: string;
  currentStep: number;
  totalSteps: number;
}

/**
 * @description Sticky breadcrumb header for the Pre-Assessment quiz: brand mark + page label on
 * the left, a "current of total" question counter on the right, sitting above a full-width
 * progress line whose fill grows with `currentStep / totalSteps`. Visually distinct from
 * `OnboardingTopBar` (no Back button, breadcrumb style instead of a centered logo) since the quiz
 * is a separate flow from the onboarding wizard.
 * @param props - Brand copy and quiz progress.
 */
export function PreAssessmentTopBar({
  logoLabel,
  pageLabel,
  currentStep,
  totalSteps,
}: PreAssessmentTopBarProps): React.JSX.Element {
  const progressPercent = (currentStep / totalSteps) * 100;

  return (
    <div className="w-full shrink-0 bg-pb-surface">
      <div className="flex h-14 items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <PbBrandMark size={24} />
          <p className="text-sm font-bold tracking-tight text-pb-ink">{logoLabel}</p>
          <span className="text-sm text-pb-border-strong">/</span>
          <p className="text-sm text-pb-muted">{pageLabel}</p>
        </div>

        <div className="text-sm text-pb-faint">
          {'Question '}
          <span className="font-semibold text-pb-ink">{currentStep}</span>
          {` of ${totalSteps}`}
        </div>
      </div>

      <div className="h-[3px] w-full bg-pb-divider">
        <div
          className="h-full bg-pb-green-700 transition-[width] duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
}
