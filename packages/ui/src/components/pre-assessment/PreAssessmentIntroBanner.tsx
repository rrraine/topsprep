export interface PreAssessmentIntroBannerProps {
  heading?: string;
  description?: string;
}

/**
 * @description Persistent green-tinted banner shown above every quiz question, reminding the
 * student what the Pre-Assessment is for. Purely static copy — no interaction.
 * @param props - Optional copy overrides.
 */
export function PreAssessmentIntroBanner({
  heading = 'Pre-Assessment',
  description = 'Answer a short set of questions to identify your strengths and areas for improvement. Your results will be used to create your personalized study roadmap.',
}: PreAssessmentIntroBannerProps): React.JSX.Element {
  return (
    <div className="rounded-xl border-l-4 border-pb-green-700 bg-pb-green-50 px-4 py-3">
      <p className="text-sm font-bold text-pb-ink">{heading}</p>
      <p className="pt-0.5 text-xs leading-relaxed text-pb-muted">{description}</p>
    </div>
  );
}
