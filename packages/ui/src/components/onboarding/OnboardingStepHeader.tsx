export interface OnboardingStepHeaderProps {
  icon: React.ReactNode;
  heading: string;
  subheading: string;
}

/**
 * @description Centered icon-badge, heading, and subheading shown at the top of every onboarding
 * step's content. The icon itself is passed in so each step can use a different glyph.
 * @param props - Icon node and copy.
 */
export function OnboardingStepHeader({
  icon,
  heading,
  subheading,
}: OnboardingStepHeaderProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-4 pt-6 pb-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-gold/20 text-gold">
        {icon}
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-xl font-bold text-[#101828]">{heading}</h1>
        <p className="max-w-[340px] text-sm leading-relaxed text-[#99a1af]">{subheading}</p>
      </div>
    </div>
  );
}
