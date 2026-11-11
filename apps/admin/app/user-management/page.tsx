'use client';

import {
  AddUserModal,
  ColumnVisibilityPopover,
  DashboardSkeleton,
  DEFAULT_VISIBLE_USER_MANAGEMENT_COLUMNS,
  DownloadIcon,
  FilterPopover,
  MIN_VISIBLE_USER_MANAGEMENT_COLUMNS,
  PbGuidedTour,
  PlusIcon,
  SearchIcon,
  USER_MANAGEMENT_TOGGLEABLE_COLUMNS,
  UserManagementStatCard,
  UserManagementTable,
  useToast,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_INPUT_SM,
} from '@topsprep/ui';
import type { CreateUserInput, UserManagementRow } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminShell } from '../_components/AdminShell';
import {
  STUDENT_PROGRAM_OPTIONS,
  STUDENT_YEAR_LEVEL_OPTIONS,
  USER_MANAGEMENT_FILTER_GROUPS,
} from '../constants/user-management.constant';
import { createUser } from '../../lib/user-management-api';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { useUserManagement } from '../../lib/hooks/use-user-management';
import { saveUserProfilePreview } from '../../lib/user-profile-preview';

/**
 * Admin User Management: two summary cards (Total Users, Active in the last 48h) over a
 * search + filter + column-visibility toolbar and a sticky-header, internally-scrolling user
 * table, wrapped in the Pebble `AdminShell`. Data comes from `useUserManagement`, which calls the
 * `admin/users` endpoint — not yet built on the backend (the `users` table lives in `auth/` per
 * CLAUDE.md's module map, with no admin-facing list route yet), so the page renders its empty
 * state until that endpoint ships real users. Filtering/search happen client-side against
 * whatever `users` the endpoint returns.
 */
export default function AdminUserManagementPage(): React.JSX.Element {
  const router = useRouter();
  const tour = useAdminGuidedTour('user-management');
  const toast = useToast();
  const { data, isLoading, error, refetch } = useUserManagement();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(
    DEFAULT_VISIBLE_USER_MANAGEMENT_COLUMNS,
  );
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  // No optimistic row is added here — the table only reflects a new user once `refetch()`
  // resolves, so a failed `createUser` call has nothing to roll back. `AddUserModal` already
  // catches the rejection and shows an inline form error, keeping itself open for retry; this
  // handler only needs to add the success side of the toast so it's symmetric with that failure.
  const handleSubmitUser = async (input: CreateUserInput): Promise<void> => {
    await createUser(input);
    setIsAddUserOpen(false);
    refetch();
    // This table lists students only (`GET /admin/users`), so say why a new admin won't show up.
    toast.success(
      input.role === 'admin'
        ? 'Admin account created. Admins aren’t listed here — they can sign in right away.'
        : input.role === 'admin-reviewer'
          ? 'Admin reviewer account created. Reviewers aren’t listed here — they can sign in right away.'
          : 'Student account created.',
    );
  };

  const handleViewUser = (user: UserManagementRow): void => {
    saveUserProfilePreview(user);
    router.push(`/user-management/${user.id}`);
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
  const selectedLevels = selectedFilters.level ?? [];

  const filteredUsers = (data?.users ?? []).filter((user) => {
    const matchesSearch =
      normalizedQuery === '' ||
      user.name.toLowerCase().includes(normalizedQuery) ||
      user.email.toLowerCase().includes(normalizedQuery);
    const matchesLevel = selectedLevels.length === 0 || selectedLevels.includes(String(user.level));
    return matchesSearch && matchesLevel;
  });

  const isFiltering = normalizedQuery !== '' || selectedLevels.length > 0;
  const displayTotal = isFiltering ? filteredUsers.length : (data?.total ?? 0);

  return (
    <AdminShell
      activeNavId="user-management"
      title="User Management"
      description="Students on Pebble, how active they are, and their current level."
      fillHeight
      onHelpClick={tour.start}
    >
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        {error ? (
          <p role="alert" className="shrink-0 text-xs text-pb-red-600">
            Couldn&apos;t reach the User Management service — showing empty data below.
          </p>
        ) : null}

        <div id="um-stats" className="grid shrink-0 grid-cols-2 gap-4 sm:max-w-md">
          {isLoading ? (
            <>
              <DashboardSkeleton minHeight={64} />
              <DashboardSkeleton minHeight={64} />
            </>
          ) : (
            <>
              <UserManagementStatCard
                label="Total Users"
                value={data?.stats.totalUsers ?? 0}
                tone="gold"
              />
              <UserManagementStatCard
                label="Active (48h)"
                value={data?.stats.activeLast48h ?? 0}
                tone="indigo"
              />
            </>
          )}
        </div>

        <div id="um-tools" className="flex shrink-0 flex-wrap items-center gap-2">
          <FilterPopover
            groups={USER_MANAGEMENT_FILTER_GROUPS}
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
              placeholder="Search name or email…"
              aria-label="Search"
              className={`${PB_INPUT_SM} pl-9`}
            />
          </div>

          <button
            id="um-add"
            type="button"
            onClick={() => setIsAddUserOpen(true)}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
          >
            <PlusIcon className="size-3" />
            Add User
          </button>

          <button
            type="button"
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
          >
            <DownloadIcon className="size-3.5" />
            Export CSV
          </button>

          <ColumnVisibilityPopover
            columns={USER_MANAGEMENT_TOGGLEABLE_COLUMNS}
            visibleColumnIds={visibleColumnIds}
            onToggleColumn={handleToggleColumn}
            onReset={() => setVisibleColumnIds(DEFAULT_VISIBLE_USER_MANAGEMENT_COLUMNS)}
            minVisible={MIN_VISIBLE_USER_MANAGEMENT_COLUMNS}
          />
        </div>

        <div id="um-table" className="flex min-h-0 flex-1 flex-col">
          <UserManagementTable
            users={filteredUsers}
            total={displayTotal}
            visibleColumnIds={visibleColumnIds}
            isLoading={isLoading}
            emptyMessage={isFiltering ? 'No users match these filters.' : 'No users enrolled yet.'}
            onViewUser={handleViewUser}
            className="min-h-0 flex-1"
          />
        </div>
      </div>

      <AddUserModal
        open={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        onSubmit={handleSubmitUser}
        programs={STUDENT_PROGRAM_OPTIONS}
        yearLevels={STUDENT_YEAR_LEVEL_OPTIONS}
      />

      <PbGuidedTour steps={tour.steps} open={tour.open} onClose={tour.close} />
    </AdminShell>
  );
}
