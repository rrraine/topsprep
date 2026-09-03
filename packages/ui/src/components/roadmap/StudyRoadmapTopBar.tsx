import { TopsPrepMark } from '../icons/TopsPrepMark';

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
    <div className="w-full shrink-0 bg-white">
      <div className="flex h-14 items-center px-6">
        <span className="flex size-6 items-center justify-center rounded-md bg-gold/15">
          <TopsPrepMark className="size-4" />
        </span>
        <p className="pl-2 font-heading text-sm font-bold tracking-tight text-[#101828]">
          {logoLabel}
        </p>
        <span className="px-2 text-sm text-[#d1d5dc]">/</span>
        <p className="text-sm text-[#6a7282]">{pageLabel}</p>
      </div>

      <div className="h-[3px] w-full bg-gold" />
    </div>
  );
}
