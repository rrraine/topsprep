'use client';

import {
  AddQuestionModal,
  ColumnVisibilityPopover,
  CONTENT_BANK_TOGGLEABLE_COLUMNS,
  ContentBankTable,
  DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS,
  DownloadIcon,
  EyeIcon,
  FilterPopover,
  ImportCsvModal,
  MIN_VISIBLE_CONTENT_BANK_COLUMNS,
  PbGuidedTour,
  PlusIcon,
  QuestionConfirmationModal,
  SearchIcon,
  UploadIcon,
  useToast,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_INPUT_SM,
} from '@topsprep/ui';
import type {
  ContentBankItem,
  ContentBankItemDetail,
  ContentBankStatus,
  ContentBankSort,
  CreateContentBankItemInput,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  buildDomainFilterGroup,
  buildTopicFilterGroup,
  CONTENT_BANK_DEFAULT_SORT,
  CONTENT_BANK_FILTER_GROUPS,
  CONTENT_BANK_SEARCH_DEBOUNCE_MS,
  CONTENT_BANK_SORT_FIELD_BY_COLUMN,
} from '../constants/content-bank.constant';
import { AdminShell } from '../_components/AdminShell';
import {
  bulkDeleteContentBankItems,
  bulkUpdateContentBankStatus,
  createContentBankItem,
  exportContentBankItems,
  fetchSyllabusTaxonomy,
  importContentBankItems,
  updatePublishedContentBankItem,
  uploadContentBankContextImage,
} from '../../lib/content-bank-api';
import { toEditInput } from '../../lib/to-edit-input';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { useContentBankItemsPage } from '../../lib/hooks/use-content-bank-items-page';
import { useAdminRole } from '../_components/AdminRoleProvider';
import {
  QUESTION_STATUS_META,
  REVIEWER_AUTHORING_STATUSES,
} from '../constants/content-bank.constant';
import {
  DeleteQuestionConfirmModal,
  type DeleteQuestionTarget,
} from './_components/DeleteQuestionConfirmModal';
import { BulkActionBar } from './_components/BulkActionBar';
import {
  BulkActionConfirmModal,
  type BulkActionRequest,
} from './_components/BulkActionConfirmModal';
import { QuestionDetailModal } from './_components/QuestionDetailModal';

/**
 * Admin Content Bank: search + filter + column-visibility toolbar over a sticky-header,
 * internally-scrolling item table, wrapped in the Pebble `AdminShell`. Data comes from
 * `useContentBankItemsPage` (`GET /admin/content-bank/items`): the server does the search, filtering,
 * sorting and paging, so only one page of rows is ever loaded at a time (Previous/Next in the
 * table footer move between pages).
 *
 * Each row opens in the View question modal (no page change), where the admin can move its status,
 * edit a published question in place, or delete it. Every delete goes through `DeleteQuestionConfirmModal` first. Adds, imports, status
 * changes and deletes each notify the other admins (server-side), and the table refetches after
 * each one.
 */
export default function AdminContentBankPage(): React.JSX.Element {
  const toast = useToast();
  const router = useRouter();
  // Admin reviewers add and import questions but can't delete them or publish directly: they
  // reject a question instead, and publishing needs a second person's approval.
  const isAdmin = useAdminRole() === 'admin';
  const tour = useAdminGuidedTour('content-bank');
  const authoringStatuses = isAdmin ? undefined : REVIEWER_AUTHORING_STATUSES;

  const [searchQuery, setSearchQuery] = useState('');
  // What the server is actually asked for: it trails the search box so a request isn't sent on
  // every keystroke.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [sort, setSort] = useState<ContentBankSort>(CONTENT_BANK_DEFAULT_SORT);
  const listQuery = { search: debouncedSearch, filters: selectedFilters, sort };
  const { items, total, page, totalPages, isLoading, error, goToPage, refetch } =
    useContentBankItemsPage(listQuery);

  // The ticked rows belong to the search/filters/sort they were ticked under: change any of them
  // and the selection no longer applies. Only rows still in the list count.
  const listKey = JSON.stringify(listQuery);
  const [selection, setSelection] = useState<{ key: string; ids: string[] }>({
    key: listKey,
    ids: [],
  });
  const selectedIds = useMemo(() => {
    const onScreen = new Set((items ?? []).map((item) => item.id));
    return new Set(selection.key === listKey ? selection.ids.filter((id) => onScreen.has(id)) : []);
  }, [selection, listKey, items]);
  const [bulkRequest, setBulkRequest] = useState<BulkActionRequest | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(
    DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS,
  );

  const [isAddQuestionOpen, setIsAddQuestionOpen] = useState(false);
  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [taxonomy, setTaxonomy] = useState<SyllabusTaxonomyDomain[]>([]);

  // Fetched once, not re-fetched per modal open — the taxonomy is reference data, not something
  // that changes while an admin is mid-session authoring questions.
  useEffect(() => {
    const controller = new AbortController();
    fetchSyllabusTaxonomy(controller.signal).then(setTaxonomy);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearch(searchQuery),
      CONTENT_BANK_SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // The Topic filter group is built from the real taxonomy (391 Topics), not a static list —
  // see `buildTopicFilterGroup`'s doc comment.
  const filterGroups = useMemo(
    () => [
      buildDomainFilterGroup(taxonomy),
      buildTopicFilterGroup(taxonomy),
      ...CONTENT_BANK_FILTER_GROUPS,
    ],
    [taxonomy],
  );
  const [confirmation, setConfirmation] = useState<{
    variant: 'success' | 'error';
    status: ContentBankStatus;
  } | null>(null);
  const [pendingRetryValues, setPendingRetryValues] = useState<CreateContentBankItemInput>();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteQuestionTarget | null>(null);
  // Set when Delete was pressed inside the View modal, so "Keep question" goes back to it.
  const [returnToViewId, setReturnToViewId] = useState<string | null>(null);

  const handleDeleteFromTable = (item: ContentBankItem): void => {
    setReturnToViewId(null);
    setDeleteTarget({
      id: item.id,
      question: item.question,
      topic: item.topic,
      status: item.status,
    });
  };

  // One modal at a time: the View modal closes while the confirmation is up (both listen for
  // Escape), and reopens if the admin keeps the question.
  const handleDeleteFromView = (item: ContentBankItemDetail): void => {
    setReturnToViewId(item.id);
    setViewingId(null);
    setDeleteTarget({
      id: item.id,
      question: item.question,
      topic: item.topic.name,
      status: item.status,
    });
  };

  // Same hand-off for Edit: the View modal closes while the form is up, and Cancel brings it back.
  const [editTarget, setEditTarget] = useState<ContentBankItemDetail | null>(null);

  const handleEditFromView = (item: ContentBankItemDetail): void => {
    if (taxonomy.length === 0) {
      toast.error("Couldn't load the syllabus topics, so this question can't be edited right now.");
      return;
    }
    setViewingId(null);
    setEditTarget(item);
  };

  const handleCancelEdit = (): void => {
    if (editTarget) setViewingId(editTarget.id);
    setEditTarget(null);
  };

  const handleSaveEdit = async (input: CreateContentBankItemInput): Promise<void> => {
    if (!editTarget) return;
    try {
      await updatePublishedContentBankItem(editTarget.id, input);
      toast.success('Changes saved. The question is still published.');
      setViewingId(editTarget.id);
      setEditTarget(null);
      refetch();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save your changes.");
    }
  };

  const handleCancelDelete = (): void => {
    setDeleteTarget(null);
    if (returnToViewId) setViewingId(returnToViewId);
    setReturnToViewId(null);
  };

  const handleDeleted = (): void => {
    setDeleteTarget(null);
    setReturnToViewId(null);
    toast.success('Question deleted.');
    refetch();
  };

  const handleStatusChanged = (id: string, status: ContentBankStatus): void => {
    setViewingId(id);
    toast.success(
      status === 'published'
        ? 'Question approved and published.'
        : `Question moved to ${QUESTION_STATUS_META[status].label}.`,
    );
    refetch();
  };

  const handleOpenAddQuestion = (): void => {
    setPendingRetryValues(undefined);
    setIsAddQuestionOpen(true);
  };

  const handleSubmitQuestion = async (input: CreateContentBankItemInput): Promise<void> => {
    try {
      await createContentBankItem(input);
      setIsAddQuestionOpen(false);
      setPendingRetryValues(undefined);
      setConfirmation({ variant: 'success', status: input.status });
      refetch();
    } catch {
      setIsAddQuestionOpen(false);
      setPendingRetryValues(input);
      setConfirmation({ variant: 'error', status: input.status });
    }
  };

  // `ImportCsvModal` already validated every row it hands over, so the rows go up in one request:
  // the server saves them one by one (a bad row doesn't sink the rest) and sends the other admins
  // one notification for the whole file. A failed request throws, which keeps the modal open.
  const handleImportCsv = async (inputs: CreateContentBankItemInput[]): Promise<void> => {
    try {
      const { created, updated, failed } = await importContentBankItems(inputs);
      const parts = [
        created > 0 ? `${created} question${created === 1 ? '' : 's'} added` : null,
        updated > 0 ? `${updated} updated in place` : null,
      ].filter((part): part is string => part !== null);
      const summary = parts.length > 0 ? parts.join(', ') : 'Nothing new to import';
      if (failed.length === 0) {
        toast.success(`${summary}.`);
      } else {
        const rows = failed.map((row) => row.row).join(', ');
        toast.error(`${summary}. Couldn't import row${failed.length === 1 ? '' : 's'} ${rows}.`);
      }
      refetch();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't import these questions.");
      throw caught;
    }
  };

  // "Save & add another with same context": the modal stays open, so the outcome is a toast
  // rather than the confirmation pop-up, and a failure leaves the form filled in to retry.
  const handleSubmitQuestionAndContinue = async (
    input: CreateContentBankItemInput,
  ): Promise<boolean> => {
    try {
      await createContentBankItem(input);
      toast.success('Question added. The next one keeps the same location and context.');
      refetch();
      return true;
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't add this question.");
      return false;
    }
  };

  const handleAddAnotherQuestion = (): void => {
    setConfirmation(null);
    setPendingRetryValues(undefined);
    setIsAddQuestionOpen(true);
  };

  const handleRetryQuestion = (): void => {
    setConfirmation(null);
    setIsAddQuestionOpen(true);
  };

  const handleToggleFilterOption = (groupId: string, value: string): void => {
    setSelectedFilters((prev) => {
      const current = prev[groupId] ?? [];
      const next = current.includes(value)
        ? current.filter((existing) => existing !== value)
        : [...current, value];
      return { ...prev, [groupId]: next };
    });
  };

  const handleToggleColumn = (columnId: string): void => {
    setVisibleColumnIds((prev) =>
      prev.includes(columnId) ? prev.filter((id) => id !== columnId) : [...prev, columnId],
    );
  };

  // Same column twice flips the direction; a new column starts from newest/A–Z (descending for
  // dates, ascending for text).
  const handleSortChange = (columnId: string): void => {
    setSort((current) =>
      current.columnId === columnId
        ? { columnId, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { columnId, direction: columnId === 'lastUpdated' ? 'desc' : 'asc' },
    );
  };

  const handleToggleRow = (item: ContentBankItem): void => {
    const ids = new Set(selectedIds);
    if (!ids.delete(item.id)) ids.add(item.id);
    setSelection({ key: listKey, ids: [...ids] });
  };

  // The header checkbox ticks every row on screen, or clears them when they're all ticked.
  const handleToggleAllRows = (): void => {
    const onScreen = (items ?? []).map((item) => item.id);
    const allTicked = onScreen.length > 0 && onScreen.every((id) => selectedIds.has(id));
    setSelection({ key: listKey, ids: allTicked ? [] : onScreen });
  };

  // Runs the confirmed bulk action. Every question is checked on its own server-side, so some can
  // be skipped: the toast says how many moved and why the rest didn't, and those stay ticked.
  const handleConfirmBulk = async (request: BulkActionRequest): Promise<void> => {
    const ids = [...selectedIds];
    const result =
      request.kind === 'delete'
        ? await bulkDeleteContentBankItems(ids)
        : await bulkUpdateContentBankStatus(ids, request.status);
    const noun = (count: number): string => `${count} question${count === 1 ? '' : 's'}`;
    const done =
      request.kind === 'delete'
        ? `${noun(result.succeeded)} deleted`
        : `${noun(result.succeeded)} moved to ${QUESTION_STATUS_META[request.status].label}`;
    if (result.failed.length === 0) {
      toast.success(`${done}.`);
    } else {
      const reason = result.failed[0]!.message;
      const more = result.failed.length > 1 ? ` (and ${result.failed.length - 1} more)` : '';
      toast.error(`${done}. ${noun(result.failed.length)} skipped: ${reason}${more}`);
    }
    setSelection({ key: listKey, ids: result.failed.map((failure) => failure.id) });
    setBulkRequest(null);
    refetch();
  };

  // Downloads every question matching the current search and filters, not just the loaded rows.
  const handleExport = async (): Promise<void> => {
    setIsExporting(true);
    try {
      const blob = await exportContentBankItems({ page: 1, ...listQuery });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `content-bank-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't export the Content Bank.");
    } finally {
      setIsExporting(false);
    }
  };

  const hasActiveFilters = Object.values(selectedFilters).some((values) => values.length > 0);
  const isFiltering = debouncedSearch.trim() !== '' || hasActiveFilters;

  return (
    <AdminShell
      activeNavId="content-bank"
      title="Content Bank"
      description="Every practice item, its status, and where it sits in the TOPCIT syllabus."
      fillHeight
      onHelpClick={tour.start}
    >
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        {error ? (
          <p role="alert" className="shrink-0 text-xs text-pb-red-600">
            Couldn&apos;t reach the Content Bank service — showing empty data below.
          </p>
        ) : null}

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div id="cb-filter">
            <FilterPopover
              groups={filterGroups}
              selected={selectedFilters}
              onToggleOption={handleToggleFilterOption}
              onClearAll={() => setSelectedFilters({})}
            />
          </div>

          <div className="hidden h-0 sm:block sm:flex-1" />

          <div id="cb-search" className="relative w-full sm:w-[288px]">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-pb-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search questions or topics…"
              aria-label="Search"
              className={`${PB_INPUT_SM} pl-9`}
            />
          </div>

          <button
            id="cb-add"
            type="button"
            onClick={handleOpenAddQuestion}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
          >
            <PlusIcon className="size-3" />
            Add Question
          </button>
          <button
            id="cb-import"
            type="button"
            onClick={() => setIsImportCsvOpen(true)}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
          >
            <UploadIcon className="size-3.5" />
            Import
          </button>
          <button
            id="cb-export"
            type="button"
            onClick={() => void handleExport()}
            disabled={isExporting}
            aria-busy={isExporting}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
          >
            <DownloadIcon className="size-3.5" />
            {isExporting ? 'Exporting…' : 'Export CSV'}
          </button>

          <button
            id="cb-preview"
            type="button"
            onClick={() =>
              router.push(
                `/content-bank/preview?q=${encodeURIComponent(JSON.stringify(listQuery))}`,
              )
            }
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
          >
            <EyeIcon className="size-3.5" />
            Preview
          </button>

          <ColumnVisibilityPopover
            columns={CONTENT_BANK_TOGGLEABLE_COLUMNS}
            visibleColumnIds={visibleColumnIds}
            onToggleColumn={handleToggleColumn}
            onReset={() => setVisibleColumnIds(DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS)}
            minVisible={MIN_VISIBLE_CONTENT_BANK_COLUMNS}
          />
        </div>

        {isAdmin ? (
          <BulkActionBar
            count={selectedIds.size}
            onMoveStatus={(status) => setBulkRequest({ kind: 'status', status })}
            onDelete={() => setBulkRequest({ kind: 'delete' })}
            onClear={() => setSelection({ key: listKey, ids: [] })}
          />
        ) : null}

        <div id="cb-table" className="flex min-h-0 flex-1 flex-col">
          <ContentBankTable
            items={items ?? []}
            total={total}
            page={page}
            totalPages={totalPages}
            onPageChange={goToPage}
            selectedIds={isAdmin ? selectedIds : undefined}
            onToggleRow={isAdmin ? handleToggleRow : undefined}
            onToggleAllRows={isAdmin ? handleToggleAllRows : undefined}
            sort={sort}
            sortableColumnIds={Object.keys(CONTENT_BANK_SORT_FIELD_BY_COLUMN)}
            onSortChange={handleSortChange}
            visibleColumnIds={visibleColumnIds}
            isLoading={isLoading}
            emptyMessage={
              isFiltering
                ? 'No questions match these filters.'
                : 'No questions in the Content Bank yet.'
            }
            className="min-h-0 flex-1"
            onViewItem={(item) => setViewingId(item.id)}
            onDeleteItem={isAdmin ? handleDeleteFromTable : undefined}
          />
        </div>
      </div>

      <AddQuestionModal
        open={isAddQuestionOpen}
        onClose={() => setIsAddQuestionOpen(false)}
        onSubmit={handleSubmitQuestion}
        onSubmitAndContinue={handleSubmitQuestionAndContinue}
        taxonomy={taxonomy}
        initialValues={pendingRetryValues}
        statusOptions={authoringStatuses}
        onUploadContextImage={uploadContentBankContextImage}
      />

      <AddQuestionModal
        open={editTarget !== null}
        onClose={handleCancelEdit}
        onSubmit={handleSaveEdit}
        taxonomy={taxonomy}
        initialValues={editTarget ? toEditInput(editTarget, 'published') : undefined}
        mode="edit"
        onUploadContextImage={uploadContentBankContextImage}
      />

      <ImportCsvModal
        open={isImportCsvOpen}
        onClose={() => setIsImportCsvOpen(false)}
        onImport={handleImportCsv}
        allowedStatuses={authoringStatuses}
      />

      <QuestionDetailModal
        itemId={viewingId}
        onClose={() => setViewingId(null)}
        onRequestDelete={isAdmin ? handleDeleteFromView : undefined}
        onRequestEdit={handleEditFromView}
        onStatusChanged={handleStatusChanged}
      />

      <BulkActionConfirmModal
        request={bulkRequest}
        count={selectedIds.size}
        onCancel={() => setBulkRequest(null)}
        onConfirm={handleConfirmBulk}
      />

      <DeleteQuestionConfirmModal
        target={deleteTarget}
        onCancel={handleCancelDelete}
        onDeleted={handleDeleted}
      />

      <QuestionConfirmationModal
        open={confirmation !== null}
        onClose={() => setConfirmation(null)}
        variant={confirmation?.variant ?? 'success'}
        status={confirmation?.status}
        onAddAnother={handleAddAnotherQuestion}
        onRetry={handleRetryQuestion}
      />

      <PbGuidedTour steps={tour.steps} open={tour.open} onClose={tour.close} />
    </AdminShell>
  );
}
