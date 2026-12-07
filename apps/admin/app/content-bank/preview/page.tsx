'use client';

import type { CreateContentBankItemInput, SyllabusTaxonomyDomain } from '@topsprep/types';
import {
  ChevronLeftIcon,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  useToast,
} from '@topsprep/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '../../_components/AdminShell';
import { CONTENT_BANK_DEFAULT_SORT } from '../../constants/content-bank.constant';
import {
  fetchSyllabusTaxonomy,
  updatePublishedContentBankItem,
  uploadContentBankContextImage,
} from '../../../lib/content-bank-api';
import { findEditProblem } from '../../../lib/preview-edit-rules';
import { updateReviewItem } from '../../../lib/review-queue-api';
import { toEditInput } from '../../../lib/to-edit-input';
import { useContentBankItemDetail } from '../../../lib/hooks/use-content-bank-item-detail';
import {
  useContentBankItems,
  type ContentBankListQuery,
} from '../../../lib/hooks/use-content-bank-items';
import { PreviewEditCard } from './_components/PreviewEditCard';
import { PreviewExamCard } from './_components/PreviewExamCard';
import { PreviewQuestionList } from './_components/PreviewQuestionList';
import { PreviewSettingsForm } from './_components/PreviewSettingsForm';

const DISCARD_PROMPT = 'Discard your unsaved changes?';

/** The question being edited: its starting values (as JSON, to tell whether anything changed) and
 *  the values as edited so far. */
interface EditDraft {
  id: string;
  seed: string;
  input: CreateContentBankItemInput;
}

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
  const toast = useToast();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawQuery = searchParams.get('q');
  const listQuery = useMemo(() => parseListQuery(rawQuery), [rawQuery]);
  const { items, total, isLoading, loadMore, refetch } = useContentBankItems(listQuery);

  const rows = items ?? [];
  const requestedId = searchParams.get('id');
  // With no (or an unknown) `id` the first loaded question is shown.
  const selectedId =
    rows.find((item) => item.id === requestedId)?.id ?? requestedId ?? rows[0]?.id ?? null;
  const position = rows.findIndex((item) => item.id === selectedId);
  const {
    detail,
    isLoading: isDetailLoading,
    error,
    reload,
  } = useContentBankItemDetail(selectedId);

  const [taxonomy, setTaxonomy] = useState<SyllabusTaxonomyDomain[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetchSyllabusTaxonomy(controller.signal).then(setTaxonomy);
    return () => controller.abort();
  }, []);

  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isEditing = draft !== null && detail !== null && draft.id === detail.id;
  const isDirty = draft !== null && JSON.stringify(draft.input) !== draft.seed;
  const problem =
    isEditing && detail
      ? findEditProblem(draft.input, { allowEmptyExplanation: !detail.explanation.trim() })
      : null;

  // The browser asks before the tab closes or reloads with edits that aren't saved.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  /** True when it's fine to leave the question being edited. */
  const canLeaveEdit = (): boolean => !isDirty || window.confirm(DISCARD_PROMPT);

  const startEdit = (): void => {
    if (!detail) return;
    if (taxonomy.length === 0) {
      toast.error("Couldn't load the syllabus topics, so this question can't be edited right now.");
      return;
    }
    const input = toEditInput(detail, detail.status);
    setSaveError(null);
    setDraft({ id: detail.id, seed: JSON.stringify(input), input });
  };

  const cancelEdit = (): void => {
    if (!canLeaveEdit()) return;
    setDraft(null);
    setSaveError(null);
  };

  const save = async (): Promise<void> => {
    if (!draft || !detail || problem) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      // A published question is edited in place; one still in review goes through the Review
      // queue, which keeps "someone else approves your edits" true.
      if (detail.status === 'published') {
        await updatePublishedContentBankItem(detail.id, draft.input);
      } else {
        await updateReviewItem(detail.id, draft.input);
      }
      toast.success(
        detail.status === 'published'
          ? 'Changes saved. The question is still published.'
          : 'Changes saved. Someone else will need to approve this question.',
      );
      setDraft(null);
      reload();
      refetch();
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "Couldn't save your changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const select = (id: string): void => {
    if (id === selectedId) return;
    if (!canLeaveEdit()) return;
    setDraft(null);
    setSaveError(null);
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
          onClick={() => {
            if (canLeaveEdit()) router.push('/content-bank');
          }}
          aria-label="Back to the Content Bank"
          title="Back to the Content Bank"
          className="flex size-9 items-center justify-center rounded-full border border-pb-border bg-pb-surface text-pb-ink hover:bg-pb-surface-2"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      }
      fillHeight
    >
      <div
        className={`grid gap-4 lg:min-h-0 lg:flex-1 ${isEditing ? 'lg:grid-cols-[260px_minmax(0,1fr)_280px]' : 'lg:grid-cols-[260px_minmax(0,1fr)]'}`}
      >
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
          ) : detail && isEditing && draft ? (
            <div className="flex min-h-0 flex-col gap-3">
              <PreviewEditCard
                value={draft.input}
                number={Math.max(position, 0) + 1}
                onChange={(input) => setDraft({ ...draft, input })}
              />
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={problem !== null || isSaving || !isDirty}
                  aria-busy={isSaving}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
                >
                  {isSaving ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={cancelEdit}
                  disabled={isSaving}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
                >
                  Cancel
                </button>
                {problem ? (
                  <p className="text-xs text-pb-muted" aria-live="polite">
                    Can&apos;t save yet: {problem}
                  </p>
                ) : null}
                {saveError ? (
                  <p role="alert" className="text-xs font-semibold text-pb-red-600">
                    {saveError}
                  </p>
                ) : null}
              </div>
            </div>
          ) : detail ? (
            <PreviewExamCard
              detail={detail}
              number={Math.max(position, 0) + 1}
              onEdit={startEdit}
            />
          ) : (
            <p className="text-sm text-pb-muted">Choose a question on the left.</p>
          )}
        </div>
        {isEditing && draft ? (
          <PreviewSettingsForm
            value={draft.input}
            taxonomy={taxonomy}
            onChange={(input) => setDraft({ ...draft, input })}
            typeLocked={Boolean(draft.input.practicalKind)}
            onUploadImage={uploadContentBankContextImage}
          />
        ) : null}
      </div>
    </AdminShell>
  );
}
