'use client';

import { ChevronLeftIcon } from '@topsprep/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { AdminShell } from '../../_components/AdminShell';
import { CONTENT_BANK_DEFAULT_SORT } from '../../constants/content-bank.constant';
import { useContentBankItemDetail } from '../../../lib/hooks/use-content-bank-item-detail';
import {
  useContentBankItems,
  type ContentBankListQuery,
} from '../../../lib/hooks/use-content-bank-items';
import { PreviewExamCard } from './_components/PreviewExamCard';
import { PreviewQuestionList } from './_components/PreviewQuestionList';

const DEFAULT_QUERY: ContentBankListQuery = {
  search: '',
  filters: {},
  sort: CONTENT_BANK_DEFAULT_SORT,
};

/** The list's search, filters and sort, carried over from the Content Bank in one `q` parameter
 *  (JSON), so the Preview list shows the same questions in the same order. */
function parseListQuery(raw: string | null): ContentBankListQuery {
  if (!raw) return DEFAULT_QUERY;
  try {
    const parsed = JSON.parse(raw) as Partial<ContentBankListQuery>;
    return {
      search: typeof parsed.search === 'string' ? parsed.search : '',
      filters: parsed.filters && typeof parsed.filters === 'object' ? parsed.filters : {},
      sort: parsed.sort ?? CONTENT_BANK_DEFAULT_SORT,
    };
  } catch {
    return DEFAULT_QUERY;
  }
}

/**
 * Content Bank Preview: the questions listed on the left (in the Content Bank's order, twenty at
 * a time) and the selected one drawn the way the Mock Exam shows it to a student, so the admin
 * can check its layout.
 *
 * Wrapped in `Suspense` because `useSearchParams` needs a boundary for static rendering.
 */
export default function ContentBankPreviewPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <ContentBankPreviewContent />
    </Suspense>
  );
}

function ContentBankPreviewContent(): React.JSX.Element {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawQuery = searchParams.get('q');
  const listQuery = useMemo(() => parseListQuery(rawQuery), [rawQuery]);
  const { items, total, isLoading, loadMore } = useContentBankItems(listQuery);

  const rows = items ?? [];
  const requestedId = searchParams.get('id');
  // With no (or an unknown) `id` the first loaded question is shown.
  const selectedId =
    rows.find((item) => item.id === requestedId)?.id ?? requestedId ?? rows[0]?.id ?? null;
  const position = rows.findIndex((item) => item.id === selectedId);
  const { detail, isLoading: isDetailLoading, error } = useContentBankItemDetail(selectedId);

  const select = (id: string): void => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('id', id);
    router.replace(`${pathname}?${next.toString()}`);
  };

  return (
    <AdminShell
      activeNavId="content-bank"
      title="Preview"
      description="Questions as a student sees them in the Mock Exam."
      titleLeading={
        <button
          type="button"
          onClick={() => router.push('/content-bank')}
          aria-label="Back to the Content Bank"
          title="Back to the Content Bank"
          className="flex size-9 items-center justify-center rounded-full border border-pb-border bg-pb-surface text-pb-ink hover:bg-pb-surface-2"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      }
      fillHeight
    >
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[260px_minmax(0,1fr)]">
        <PreviewQuestionList
          items={rows}
          total={total}
          selectedId={selectedId}
          onSelect={select}
          onShowMore={loadMore}
          isLoading={isLoading}
        />
        <div className="flex min-h-0 flex-col">
          {isDetailLoading ? (
            <p className="text-sm text-pb-muted" aria-live="polite">
              Loading question…
            </p>
          ) : error ? (
            <p role="alert" className="text-sm font-semibold text-pb-red-600">
              {error}
            </p>
          ) : detail ? (
            <PreviewExamCard detail={detail} number={Math.max(position, 0) + 1} />
          ) : (
            <p className="text-sm text-pb-muted">Choose a question on the left.</p>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
