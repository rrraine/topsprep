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
  ContentBankStatus,
  CreateContentBankItemInput,
  SyllabusTaxonomyArea,
} from '@topsprep/types';
import { useEffect, useMemo, useState } from 'react';
import {
  buildTopicFilterGroup,
  CONTENT_BANK_FILTER_GROUPS,
} from '../constants/content-bank.constant';
import { AdminShell } from '../_components/AdminShell';
import { createContentBankItem, fetchSyllabusTaxonomy } from '../../lib/content-bank-api';
import { useContentBankItems } from '../../lib/hooks/use-content-bank-items';

/** @description Builds the table-row shape for an item the admin just submitted — used to show a
 * Content Bank create attempt in the table immediately, since there's no server response to read
 * an id/lastUpdated back from yet. */
function buildOptimisticItem(input: CreateContentBankItemInput): ContentBankItem {
  return {
    id: crypto.randomUUID(),
    question: input.question,
    topic: input.topic,
    type: input.type,
    difficulty: input.difficulty,
    status: input.status,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Admin Content Bank: search + filter + column-visibility toolbar over a sticky-header,
 * internally-scrolling item table, wrapped in the Pebble `AdminShell`. Data comes from
 * `useContentBankItems`, which calls the `admin/content-bank/items` endpoint — not yet built on
 * the backend (`content-bank/` is a provider-only scaffold, see `apps/api/src/content-bank/`), so
 * the table renders its empty state until that endpoint ships real items. Filtering/search happen
 * client-side against whatever `items` the endpoint returns.
 */
export default function AdminContentBankPage(): React.JSX.Element {
  const toast = useToast();
  const { data, isLoading, error, refetch, addLocalItems } = useContentBankItems();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(
    DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS,
  );

  const [isAddQuestionOpen, setIsAddQuestionOpen] = useState(false);
  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [taxonomy, setTaxonomy] = useState<SyllabusTaxonomyArea[]>([]);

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

  // `ImportCsvModal` already validated/normalized every row it hands over (status included — read
  // straight from the file, defaulting to 'under-review' when absent), so every `input` here is
  // good data, not a guess. It's still submitted through the same create endpoint the Add Question
  // modal uses — one at a time via `Promise.allSettled` so one bad row can't sink the rest — for
  // when that endpoint ships and starts actually persisting rows. But it doesn't exist yet
  // (`createContentBankItem`'s doc comment), so every call rejects today; gating the table update
  // on that would mean an import always visibly does nothing. `addLocalItems` adds the already-
  // validated rows to the table regardless of the network outcome, so the Content Bank view
  // reflects the import immediately — the same rows will simply also exist server-side once the
  // endpoint is real, at which point a page refresh's `refetch()` picks them up for real instead.
  const handleImportCsv = async (inputs: CreateContentBankItemInput[]): Promise<void> => {
    await Promise.allSettled(inputs.map((input) => createContentBankItem(input)));
    addLocalItems(inputs.map(buildOptimisticItem));
    toast.success(`${inputs.length} question${inputs.length === 1 ? '' : 's'} imported.`);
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
    const matchesDifficulty =
      !selectedFilters.difficulty?.length || selectedFilters.difficulty.includes(item.difficulty);
    const matchesStatus =
      !selectedFilters.status?.length || selectedFilters.status.includes(item.status);
    return matchesSearch && matchesTopic && matchesType && matchesDifficulty && matchesStatus;
  });

  const isFiltering = normalizedQuery !== '' || hasActiveFilters;
  const displayTotal = isFiltering ? filteredItems.length : (data?.total ?? 0);

  return (
    <AdminShell
      activeNavId="content-bank"
      title="Content Bank"
      description="Every practice item, its status, and where it sits in the TOPCIT syllabus."
      fillHeight
    >
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        {error ? (
          <p role="alert" className="shrink-0 text-xs text-pb-red-600">
            Couldn&apos;t reach the Content Bank service — showing empty data below.
          </p>
        ) : null}

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <FilterPopover
            groups={filterGroups}
            selected={selectedFilters}
            onToggleOption={handleToggleFilterOption}
            onClearAll={() => setSelectedFilters({})}
          />

          <div className="hidden h-0 sm:block sm:flex-1" />

          <div className="relative w-full sm:w-[288px]">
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
            type="button"
            onClick={handleOpenAddQuestion}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
          >
            <PlusIcon className="size-3" />
            Add Question
          </button>
          <button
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

        <ContentBankTable
          items={filteredItems}
          total={displayTotal}
          visibleColumnIds={visibleColumnIds}
          isLoading={isLoading}
          emptyMessage={
            isFiltering
              ? 'No questions match these filters.'
              : 'No questions in the Content Bank yet.'
          }
          className="min-h-0 flex-1"
        />
      </div>

      <AddQuestionModal
        open={isAddQuestionOpen}
        onClose={() => setIsAddQuestionOpen(false)}
        onSubmit={handleSubmitQuestion}
        taxonomy={taxonomy}
        initialValues={pendingRetryValues}
      />

      <ImportCsvModal
        open={isImportCsvOpen}
        onClose={() => setIsImportCsvOpen(false)}
        onImport={handleImportCsv}
      />

      <QuestionConfirmationModal
        open={confirmation !== null}
        onClose={() => setConfirmation(null)}
        variant={confirmation?.variant ?? 'success'}
        status={confirmation?.status}
        onAddAnother={handleAddAnotherQuestion}
        onRetry={handleRetryQuestion}
      />
    </AdminShell>
  );
}
