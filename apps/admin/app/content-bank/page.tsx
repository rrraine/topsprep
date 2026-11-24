'use client';

import {
  AddQuestionModal,
  ColumnVisibilityPopover,
  CONTENT_BANK_TOGGLEABLE_COLUMNS,
  ContentBankTable,
  DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS,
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
  CreateContentBankItemInput,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { useEffect, useMemo, useState } from 'react';
import {
  buildTopicFilterGroup,
  CONTENT_BANK_FILTER_GROUPS,
  PRACTICAL_FILTER_ANY,
  CONTENT_BANK_VISIBLE_STEP,
} from '../constants/content-bank.constant';
import { AdminShell } from '../_components/AdminShell';
import {
  createContentBankItem,
  fetchSyllabusTaxonomy,
  importContentBankItems,
} from '../../lib/content-bank-api';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { useContentBankItems } from '../../lib/hooks/use-content-bank-items';
import { useAdminRole } from '../_components/AdminRoleProvider';
import {
  QUESTION_STATUS_META,
  REVIEWER_AUTHORING_STATUSES,
} from '../constants/content-bank.constant';
import {
  DeleteQuestionConfirmModal,
  type DeleteQuestionTarget,
} from './_components/DeleteQuestionConfirmModal';
import { QuestionDetailModal } from './_components/QuestionDetailModal';

/**
 * Admin Content Bank: search + filter + column-visibility toolbar over a sticky-header,
 * internally-scrolling item table, wrapped in the Pebble `AdminShell`. Data comes from
 * `useContentBankItems` (`GET /admin/content-bank/items`); filtering and search run client-side.
 *
 * Each row opens in the View question modal (no page change), where the admin can move its status
 * or delete it. Every delete goes through `DeleteQuestionConfirmModal` first. Adds, imports, status
 * changes and deletes each notify the other admins (server-side), and the table refetches after
 * each one.
 */
export default function AdminContentBankPage(): React.JSX.Element {
  const toast = useToast();
  // Admin reviewers add and import questions but can't delete them or publish directly: they
  // reject a question instead, and publishing needs a second person's approval.
  const isAdmin = useAdminRole() === 'admin';
  const tour = useAdminGuidedTour('content-bank');
  const authoringStatuses = isAdmin ? undefined : REVIEWER_AUTHORING_STATUSES;
  const { data, isLoading, error, refetch } = useContentBankItems();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  // How many matching rows the table shows; "Show More" reveals the next step, and any new search
  // or filter starts back at one step.
  const [visibleCount, setVisibleCount] = useState(CONTENT_BANK_VISIBLE_STEP);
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

  // The Topic filter group is built from the real taxonomy (391 Topics), not a static list —
  // see `buildTopicFilterGroup`'s doc comment.
  const filterGroups = useMemo(
    () => [buildTopicFilterGroup(taxonomy), ...CONTENT_BANK_FILTER_GROUPS],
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
      const { created, failed } = await importContentBankItems(inputs);
      const imported = `${created} question${created === 1 ? '' : 's'} imported`;
      if (failed.length === 0) {
        toast.success(`${imported}.`);
      } else {
        const rows = failed.map((row) => row.row).join(', ');
        toast.error(`${imported}. Couldn't import row${failed.length === 1 ? '' : 's'} ${rows}.`);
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
    setVisibleCount(CONTENT_BANK_VISIBLE_STEP);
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters = Object.values(selectedFilters).some((values) => values.length > 0);

  const filteredItems = (data?.items ?? []).filter((item) => {
    const matchesSearch =
      normalizedQuery === '' ||
      item.question.toLowerCase().includes(normalizedQuery) ||
      item.topic.toLowerCase().includes(normalizedQuery);
    const matchesTopic =
      !selectedFilters.topic?.length || selectedFilters.topic.includes(item.topic);
    const matchesType = !selectedFilters.type?.length || selectedFilters.type.includes(item.type);
    const matchesStatus =
      !selectedFilters.status?.length || selectedFilters.status.includes(item.status);
    const matchesPractical =
      !selectedFilters.practical?.includes(PRACTICAL_FILTER_ANY) || Boolean(item.practicalKind);
    return matchesSearch && matchesTopic && matchesType && matchesStatus && matchesPractical;
  });

  const isFiltering = normalizedQuery !== '' || hasActiveFilters;
  // Counted from the loaded rows, not the backend's `total`: every row is already loaded, and a
  // `total` past what the backend returns would leave "Show More" with nothing to reveal.
  const displayTotal = filteredItems.length;
  const visibleItems = filteredItems.slice(0, visibleCount);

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
              onClearAll={() => {
                setVisibleCount(CONTENT_BANK_VISIBLE_STEP);
                setSelectedFilters({});
              }}
            />
          </div>

          <div className="hidden h-0 sm:block sm:flex-1" />

          <div id="cb-search" className="relative w-full sm:w-[288px]">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-pb-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => {
                setVisibleCount(CONTENT_BANK_VISIBLE_STEP);
                setSearchQuery(event.target.value);
              }}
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
            Import CSV
          </button>

          <ColumnVisibilityPopover
            columns={CONTENT_BANK_TOGGLEABLE_COLUMNS}
            visibleColumnIds={visibleColumnIds}
            onToggleColumn={handleToggleColumn}
            onReset={() => setVisibleColumnIds(DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS)}
            minVisible={MIN_VISIBLE_CONTENT_BANK_COLUMNS}
          />
        </div>

        <div id="cb-table" className="flex min-h-0 flex-1 flex-col">
          <ContentBankTable
            items={visibleItems}
            total={displayTotal}
            onShowMore={() => setVisibleCount((count) => count + CONTENT_BANK_VISIBLE_STEP)}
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
        onStatusChanged={handleStatusChanged}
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
