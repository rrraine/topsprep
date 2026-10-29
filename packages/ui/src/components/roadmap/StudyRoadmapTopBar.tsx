import { PbBrandMark } from '../pebble/PbBrand';

export interface StudyRoadmapTopBarProps {
  logoLabel: string;
  /** Breadcrumb page name shown after the logo, e.g. "Study Roadmap". */
  pageLabel: string;
}

/**
 * @description Breadcrumb header for the results screen, matching `PreAssessmentTopBar`'s
 * layout but with a fully-filled progress line (the quiz is complete) and no question counter.
 * @param props - Brand copy.
 */
export function StudyRoadmapTopBar({
  logoLabel,
  pageLabel,
}: StudyRoadmapTopBarProps): React.JSX.Element {
  return (
    <div className="w-full shrink-0 bg-pb-surface">
      <div className="flex h-14 items-center px-6">
        <PbBrandMark size={24} />
        <p className="pl-2 text-sm font-bold tracking-tight text-pb-ink">{logoLabel}</p>
        <span className="px-2 text-sm text-pb-border-strong">/</span>
        <p className="text-sm text-pb-muted">{pageLabel}</p>
      </div>

      <div className="h-[3px] w-full bg-pb-green-700" />
    </div>
  );
}
