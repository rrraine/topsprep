'use client';

export interface PbPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * @description Pagination bar (Standards §6.10): a `divider` top border, "1–5 of 14" range text
 * on the left, 32px round prev/next arrows and 32px page pills on the right. Renders nothing
 * when there's only one page, per the standard.
 * @param props - Current page (1-based), page size, total item count, and a change handler.
 */
export function PbPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  className = '',
}: PbPaginationProps): React.JSX.Element | null {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalItems, page * pageSize);

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-pb-divider pt-4 ${className}`}
    >
      <span className="text-[12px] text-pb-muted">
        {rangeStart}–{rangeEnd} of {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          title="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="relative flex size-8 items-center justify-center rounded-full border-[1.5px] border-pb-border-strong text-pb-ink transition-colors duration-200 hover:border-pb-ink"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => {
          const current = pageNumber === page;
          return (
            <button
              key={pageNumber}
              type="button"
              aria-label={`Page ${pageNumber}`}
              aria-current={current ? 'page' : undefined}
              onClick={() => onPageChange(pageNumber)}
              className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[12px] font-bold transition-colors duration-200 ${
                current
                  ? 'outline outline-[1.5px] outline-pb-ink'
                  : 'text-pb-ink hover:bg-pb-surface-3'
              }`}
            >
              {pageNumber}
            </button>
          );
        })}
        <button
          type="button"
          aria-label="Next page"
          title="Next page"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="relative flex size-8 items-center justify-center rounded-full border-[1.5px] border-pb-border-strong text-pb-ink transition-colors duration-200 hover:border-pb-ink"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true">
            <path
              d="M9 5l7 7-7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </nav>
  );
}
