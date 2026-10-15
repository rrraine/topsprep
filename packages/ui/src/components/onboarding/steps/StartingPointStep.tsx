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
  isCompleting?: boolean;
}

const MODULE_COLOR_CLASSES: Record<PreTestModule['color'], string> = {
  pink: 'bg-[#fbe4ef] text-[#a3184f]',
  green: 'bg-[#e3f5e6] text-[#1f7a3d]',
  blue: 'bg-[#e3f0fb] text-[#1f5f9e]',
  amber: 'bg-[#f5ead9] text-[#8a5a24]',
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
  isCompleting = false,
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
        disabled={isCompleting}
        onClick={onTakePreTest}
        className="flex flex-col gap-3 rounded-2xl bg-gold p-5 text-left transition-colors hover:bg-gold/90 disabled:cursor-wait disabled:opacity-60"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-[#101828]">{preTestTitle}</p>
            <span className="rounded-full bg-[#101828]/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#101828] uppercase">
              {preTestBadge}
            </span>
          </div>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#101828]/15 text-[#101828]">
            <ArrowRightIcon className="size-4" />
          </span>
        </div>

        <p className="text-xs font-medium text-[#101828]/80">{preTestMeta}</p>
        <p className="text-xs leading-relaxed text-[#101828]/70">{preTestDescription}</p>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {modules.map((module) => (
            <span
              key={module.id}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${MODULE_COLOR_CLASSES[module.color]}`}
            >
              {module.label}
            </span>
          ))}
        </div>
      </button>

      <button
        type="button"
        disabled={isCompleting}
        onClick={onSkip}
        className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#f3f4f6] bg-white p-4 text-left transition-colors hover:border-[#e5e7eb] disabled:cursor-wait disabled:opacity-60"
      >
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-[#101828]">{skipTitle}</p>
          <p className="text-xs text-[#99a1af]">{skipDescription}</p>
        </div>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282]">
          <ArrowRightIcon className="size-4" />
        </span>
      </button>

      <p className="pt-5 pb-2 text-center text-xs text-[#99a1af]">{footerNote}</p>
    </div>
  );
}
