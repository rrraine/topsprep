export interface OnboardingStepHeaderProps {
  /** Pass JSX with the highlighted keyword wrapped, e.g. `<>When are you taking{' '}
   * <OnboardingHighlight>TOPCIT</OnboardingHighlight>?</>` — see `OnboardingHighlight`. */
  heading: React.ReactNode;
  subheading: string;
}

/**
 * @description Inline keyword highlight used inside an onboarding step's heading
 * (`screenshots/03-06-onboarding-*.jpg`: "TOPCIT", "level", "weak areas", "focus" each sit on a
 * green chip within the heading text itself).
 */
export function OnboardingHighlight({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">{children}</span>;
}

/**
 * @description Left-aligned heading + subheading shown at the top of every onboarding step's
 * content (Standards `page-title` scale, 30px/700) — no icon badge, matching every reference
 * screenshot.
 * @param props - Heading (with its inline highlight already composed in) and subheading copy.
 */
export function OnboardingStepHeader({
  heading,
  subheading,
}: OnboardingStepHeaderProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5 pt-6 pb-8">
      <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">{heading}</h1>
      <p className="text-[13px] leading-relaxed text-pb-muted">{subheading}</p>
    </div>
  );
}
