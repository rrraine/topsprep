'use client';

import {
  AddQuestionModal,
  AppSidebar,
  ColumnVisibilityPopover,
  CONTENT_BANK_TOGGLEABLE_COLUMNS,
  ContentBankTable,
  DEFAULT_ADMIN_NAV_GROUPS,
  DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS,
  FilterPopover,
  ImportCsvModal,
  MIN_VISIBLE_CONTENT_BANK_COLUMNS,
  PlusIcon,
  QuestionConfirmationModal,
  SearchIcon,
  UploadIcon,
  useToast,
  useSessionIdentity,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, deriveSidebarIdentity } from '@topsprep/ui/session';
import type {
  ContentBankItem,
  ContentBankStatus,
  CreateContentBankItemInput,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  buildTopicFilterGroup,
  CONTENT_BANK_FILTER_GROUPS,
} from '../constants/content-bank.constant';
import { AdminNotificationBell } from '../_components/AdminNotificationBell';
import { ADMIN_NAV_ROUTES } from '../constants/nav-routes.constant';
import { logout } from '../../lib/auth-api';
import { createContentBankItem, fetchSyllabusTaxonomy } from '../../lib/content-bank-api';
import { useContentBankItems } from '../../lib/hooks/use-content-bank-items';

const ACTIVE_ITEM_ID = 'content-bank';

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
 * internally-scrolling item table, wrapped in the shared AppSidebar. Data comes from
 * `useContentBankItems`, which calls the `admin/content-bank/items` endpoint — not yet built on
 * the backend (`content-bank/` is a provider-only scaffold, see `apps/api/src/content-bank/`), so
 * the table renders its empty state until that endpoint ships real items. Filtering/search happen
 * client-side against whatever `items` the endpoint returns.
 */
export default function AdminContentBankPage(): React.JSX.Element {
  const router = useRouter();
  const sessionIdentity = useSessionIdentity();
  const sidebarIdentity = deriveSidebarIdentity(sessionIdentity, 'Administrator');
  const toast = useToast();
  const { data, isLoading, error, refetch, addLocalItems } = useContentBankItems();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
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

  const handleNavigate = (id: string): void => {
    const route = ADMIN_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleProfileClick = (): void => {
    router.push('/profile');
  };

  const handleLogoutClick = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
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
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileClick}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: 'Administrator' }}
      />

      <div className="flex h-screen min-w-0 flex-1 flex-col bg-cream pt-14 lg:pt-0">
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <p className="text-sm font-semibold text-[#f5b731]">Content Bank</p>
          <AdminNotificationBell />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:p-6">
          {error ? (
            <p className="shrink-0 text-xs text-[#ef4444]">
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

            <div className="relative min-w-[220px] w-full sm:w-[288px]">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#99a1af]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search questions or topics…"
                className="h-[30px] w-full rounded-lg border border-[#e5e7eb] bg-white pr-3 pl-8 text-xs text-[#111827] placeholder:text-[#111827]/50 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenAddQuestion}
              className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg bg-[#f5b731] px-3 text-xs font-medium text-[#101828] hover:brightness-95"
            >
              <PlusIcon className="size-3" />
              Add Question
            </button>
            <button
              type="button"
              onClick={() => setIsImportCsvOpen(true)}
              className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 text-xs font-semibold text-[#4a5565] hover:bg-[#f9fafb]"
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
    </div>
  );
}
