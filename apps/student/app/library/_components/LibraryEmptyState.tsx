import { PbButton } from '@topsprep/ui';

export interface LibraryEmptyStateProps {
  keyword: string;
  onClear: () => void;
}

/**
 * @description Shown when no domain has a single match (Standards §6.16 "Empty state"). Title
 * depends on whether a keyword is active; the Clear search button resets both the keyword and
 * the type filter.
 */
export function LibraryEmptyState({ keyword, onClear }: LibraryEmptyStateProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 py-11 text-center">
      <p className="text-[15px] font-bold text-pb-ink">
        {keyword.trim() ? `No questions match "${keyword.trim()}"` : 'No questions of this type'}
      </p>
      <p className="max-w-[360px] text-[13px] text-pb-muted">
        Try a different keyword, question number or question type.
      </p>
      <PbButton variant="secondary" size="sm" onClick={onClear} className="mt-2">
        Clear search
      </PbButton>
    </div>
  );
}
