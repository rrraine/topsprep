import { ArrowRightIcon } from '../../icons/ArrowRightIcon';
import { CircleCheckIcon } from '../../icons/CircleCheckIcon';
import { OnboardingStepHeader } from '../OnboardingStepHeader';

export interface PreTestModule {
  id: string;
  label: string;
  color: 'pink' | 'green' | 'blue' | 'amber';
}

export interface StartingPointStepProps {
  heading?: string;
  subheading?: string;
  preTestTitle?: string;
  preTestBadge?: string;
  preTestMeta?: string;
  preTestDescription?: string;
  modules: PreTestModule[];
  skipTitle?: string;
  skipDescription?: string;
  footerNote?: string;
  onTakePreTest: () => void;
  onSkip: () => void;
}

// Same M1–M4 domain accent tokens StudyPlanCards uses (`MODULE_DOMAIN_VAR`) — kept under the
// legacy pink/green/blue/amber names this step's callers (`onboarding.constant.ts`) already use.
const MODULE_DOMAIN_VAR: Record<PreTestModule['color'], string> = {
  pink: 'var(--pb-domain-sw)',
  green: 'var(--pb-domain-data)',
  blue: 'var(--pb-domain-sec)',
  amber: 'var(--pb-domain-biz)',
};

/**
 * @description Onboarding step 3, the final screen: offers the diagnostic pre-test as the
 * recommended path, with a manual-setup fallback. No Continue button here — each row is its own
 * exit point from the wizard.
 * @param props - Copy, module chip data, and the two exit callbacks.
 */
export function StartingPointStep({
  heading = "Let's find your starting point",
  subheading = 'Take a short TOPCIT-style assessment to measure your current competency across the four TOPCIT areas.',
  preTestTitle = 'Take Pre-Test',
  preTestBadge = 'Recommended',
  preTestMeta = '~20 questions · About 15 minutes',
  preTestDescription = 'Your results will identify your strengths and gaps across M1–M4 and help us build your personalized roadmap.',
  modules,
  skipTitle = 'Skip for Now',
  skipDescription = 'Choose your focus areas manually instead.',
  footerNote = 'You can take the pre-test later from your dashboard.',
  onTakePreTest,
  onSkip,
}: StartingPointStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <OnboardingStepHeader
        icon={<CircleCheckIcon className="size-6" />}
        heading={heading}
        subheading={subheading}
      />

      <button
        type="button"
        onClick={onTakePreTest}
        className="flex flex-col gap-3 rounded-2xl bg-pb-green-700 p-5 text-left transition-colors hover:bg-pb-green-800"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-pb-surface">{preTestTitle}</p>
            <span className="rounded-full bg-pb-surface/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-pb-surface uppercase">
              {preTestBadge}
            </span>
          </div>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pb-surface/20 text-pb-surface">
            <ArrowRightIcon className="size-4" />
          </span>
        </div>

        <p className="text-xs font-medium text-pb-surface/80">{preTestMeta}</p>
        <p className="text-xs leading-relaxed text-pb-surface/70">{preTestDescription}</p>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {modules.map((module) => (
            <span
              key={module.id}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-pb-ink"
              style={{ backgroundColor: MODULE_DOMAIN_VAR[module.color], opacity: 0.9 }}
            >
              {module.label}
            </span>
          ))}
        </div>
      </button>

      <button
        type="button"
        onClick={onSkip}
        className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-pb-border bg-pb-surface p-4 text-left transition-colors hover:border-pb-border-strong"
      >
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-pb-ink">{skipTitle}</p>
          <p className="text-xs text-pb-faint">{skipDescription}</p>
        </div>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pb-surface-3 text-pb-muted">
          <ArrowRightIcon className="size-4" />
        </span>
      </button>

      <p className="pt-5 pb-2 text-center text-xs text-pb-faint">{footerNote}</p>
    </div>
  );
}
