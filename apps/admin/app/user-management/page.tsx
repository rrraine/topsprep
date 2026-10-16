'use client';

import {
  AddUserModal,
  AppSidebar,
  ColumnVisibilityPopover,
  DashboardSkeleton,
  DEFAULT_ADMIN_NAV_GROUPS,
  DEFAULT_VISIBLE_USER_MANAGEMENT_COLUMNS,
  DownloadIcon,
  FilterPopover,
  MIN_VISIBLE_USER_MANAGEMENT_COLUMNS,
  PlusIcon,
  SearchIcon,
  USER_MANAGEMENT_TOGGLEABLE_COLUMNS,
  UserManagementStatCard,
  UserManagementTable,
  useToast,
  useSessionIdentity,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, deriveSidebarIdentity } from '@topsprep/ui/session';
import type { CreateUserInput, UserManagementRow } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminNotificationBell } from '../_components/AdminNotificationBell';
import { ADMIN_NAV_ROUTES } from '../constants/nav-routes.constant';
import {
  STUDENT_PROGRAM_OPTIONS,
  STUDENT_YEAR_LEVEL_OPTIONS,
  USER_MANAGEMENT_FILTER_GROUPS,
} from '../constants/user-management.constant';
import { logout } from '../../lib/auth-api';
import { createUser } from '../../lib/user-management-api';
import { useUserManagement } from '../../lib/hooks/use-user-management';
import { saveUserProfilePreview } from '../../lib/user-profile-preview';

const ACTIVE_ITEM_ID = 'user-management';

/**
 * Admin User Management: two summary cards (Total Users, Active in the last 48h) over a
 * search + filter + column-visibility toolbar and a sticky-header, internally-scrolling user
 * table, wrapped in the shared AppSidebar. Data comes from `useUserManagement`, which calls the
 * `admin/users` endpoint — not yet built on the backend (the `users` table lives in `auth/` per
 * CLAUDE.md's module map, with no admin-facing list route yet), so the page renders its empty
 * state until that endpoint ships real users. Filtering/search happen client-side against
 * whatever `users` the endpoint returns.
 */
export default function AdminUserManagementPage(): React.JSX.Element {
  const router = useRouter();
  const sessionIdentity = useSessionIdentity();
  const sidebarIdentity = deriveSidebarIdentity(sessionIdentity, 'Administrator');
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
        : 'Student account created.',
    );
  };

  const handleNavigate = (id: string): void => {
    const route = ADMIN_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleProfileClick = (): void => {
    router.push('/profile');
  };

  const handleViewUser = (user: UserManagementRow): void => {
    saveUserProfilePreview(user);
    router.push(`/user-management/${user.id}`);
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
          <p className="text-sm font-semibold text-[#f5b731]">User Management</p>
          <AdminNotificationBell />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:p-6">
          {error ? (
            <p className="shrink-0 text-xs text-[#ef4444]">
              Couldn&apos;t reach the User Management service — showing empty data below.
            </p>
          ) : null}

          <div className="grid shrink-0 grid-cols-2 gap-3 sm:max-w-md">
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

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <FilterPopover
              groups={USER_MANAGEMENT_FILTER_GROUPS}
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
                placeholder="Search name or email…"
                className="h-[30px] w-full rounded-lg border border-[#e5e7eb] bg-white pr-3 pl-8 text-xs text-[#111827] placeholder:text-[#111827]/50 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsAddUserOpen(true)}
              className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg bg-[#f5b731] px-3 text-xs font-medium text-[#101828] hover:brightness-95"
            >
              <PlusIcon className="size-3" />
              Add User
            </button>

            <button
              type="button"
              className="flex h-[30px] shrink-0 items-center gap-2 rounded-lg border border-[#e5e7eb] px-3 text-xs font-semibold text-[#4a5565] hover:bg-[#f9fafb]"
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
    </div>
  );
}
