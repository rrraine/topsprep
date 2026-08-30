export interface PreAssessmentIntroBannerProps {
  heading?: string;
  description?: string;
}

/**
 * @description Persistent gold-tinted banner shown above every quiz question, reminding the
 * student what the Pre-Assessment is for. Purely static copy — no interaction.
 * @param props - Optional copy overrides.
 */
export function PreAssessmentIntroBanner({
  heading = 'Pre-Assessment',
  description = 'Answer a short set of questions to identify your strengths and areas for improvement. Your results will be used to create your personalized study roadmap.',
}: PreAssessmentIntroBannerProps): React.JSX.Element {
  return (
    <div className="rounded-xl border-l-4 border-gold bg-gold/10 px-4 py-3">
      <p className="text-sm font-bold text-[#101828]">{heading}</p>
      <p className="pt-0.5 text-xs leading-relaxed text-[#6a7282]">{description}</p>
    </div>
  );
}
