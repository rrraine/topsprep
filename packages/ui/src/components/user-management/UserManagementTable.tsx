import type { UserManagementLevel, UserManagementRow } from '@topsprep/types';
import { USER_MANAGEMENT_TOGGLEABLE_COLUMNS } from '../../constants/user-management.constant';
import { DashboardEmptyState } from '../dashboard/DashboardEmptyState';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { PencilIcon } from '../icons/PencilIcon';

const LEVEL_META: Record<UserManagementLevel, { label: string; classes: string }> = {
  1: { label: 'Level 1', classes: 'bg-[#f3f4f6] text-[#6a7282]' },
  2: { label: 'Level 2', classes: 'bg-[#fff7ed] text-[#9a3412]' },
  3: { label: 'Level 3', classes: 'bg-[#fef9c3] text-[#854d0e]' },
  4: { label: 'Level 4', classes: 'bg-[#eff6ff] text-[#1e40af]' },
  5: { label: 'Level 5', classes: 'bg-[#ecfdf5] text-[#065f46]' },
  6: { label: 'Level 6', classes: 'bg-[#f0fdf4] text-[#14532d]' },
};

/** @description Two-letter initials for the row avatar, e.g. "Angela Reyes" -> "AR". */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

const SKELETON_ROW_COUNT = 6;

export interface UserManagementTableProps {
  users: UserManagementRow[];
  /** Total matching users on the backend — may exceed `users.length` when more pages exist. */
  total: number;
  /** Ids of `USER_MANAGEMENT_TOGGLEABLE_COLUMNS` currently shown. Actions is always shown. */
  visibleColumnIds: string[];
  isLoading: boolean;
  emptyMessage?: string;
  onEditUser?: (user: UserManagementRow) => void;
  onViewUser?: (user: UserManagementRow) => void;
  onShowMore?: () => void;
  className?: string;
}

/**
 * @description The User Management table card: a sticky-header table that scrolls both
 * vertically and horizontally within its own bounded region (the page never scrolls from
 * interacting with it) plus a pinned "Showing X of Y" / "Show More" footer. Renders a skeleton
 * while loading and an empty state when `users` is empty.
 * @param props - The rows to render, the column selection, loading state, and handlers.
 */
export function UserManagementTable({
  users,
  total,
  visibleColumnIds,
  isLoading,
  emptyMessage = 'No users match yet.',
  onEditUser,
  onViewUser,
  onShowMore,
  className = '',
}: UserManagementTableProps): React.JSX.Element {
  const visibleColumns = USER_MANAGEMENT_TOGGLEABLE_COLUMNS.filter((column) =>
    visibleColumnIds.includes(column.id),
  );
  const columnCount = visibleColumns.length + 1; // + Actions
  const canShowMore = !isLoading && users.length < total;

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border-[0.6px] border-[#e5e7eb] bg-white ${className}`}
    >
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <table className="w-full min-w-[760px] table-auto border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[#f9fafb]">
            <tr className="border-b border-[#e5e7eb] text-[11px] font-semibold tracking-[0.275px] text-[#6a7282] uppercase">
              {visibleColumns.map((column) => (
                <th key={column.id} className="px-4 py-3 font-semibold whitespace-nowrap">
                  {column.label}
                </th>
              ))}
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
                <tr key={index} className="border-b border-[#f9fafb]">
                  {Array.from({ length: columnCount }).map((__, cellIndex) => (
                    <td key={cellIndex} className="px-4 py-4">
                      <div className="h-4 w-full max-w-[140px] animate-pulse rounded bg-[#f3f4f6]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="p-6">
                  <DashboardEmptyState message={emptyMessage} minHeight={220} />
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const levelMeta = user.level !== null ? LEVEL_META[user.level] : null;

                return (
                  <tr key={user.id} className="border-b border-[#f9fafb] hover:bg-[#f9fafb]">
                    {visibleColumnIds.includes('name') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#fef9eb] text-[10px] font-bold text-[#c9940a]">
                            {getInitials(user.name)}
                          </span>
                          <span className="text-sm font-medium text-[#1e2939]">{user.name}</span>
                        </div>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('email') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-[#6a7282]">
                        {user.email}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('program') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-[#4a5565]">
                        {user.program}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('year') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-[#6a7282]">
                        {user.year || <span className="text-[#d1d5dc] italic">—</span>}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('level') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        {levelMeta ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${levelMeta.classes}`}
                          >
                            {levelMeta.label}
                          </span>
                        ) : (
                          <span className="text-[#d1d5dc] italic">—</span>
                        )}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('lastActive') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${
                              user.isRecentlyActive ? 'bg-[#f5b731]' : 'bg-[#d1d5db]'
                            }`}
                          />
                          <span className="text-xs text-[#6a7282]">{user.lastActiveLabel}</span>
                        </div>
                      </td>
                    ) : null}
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditUser?.(user)}
                          aria-label={`Edit ${user.name}`}
                          className="flex size-7 items-center justify-center rounded-md text-[#6a7282] hover:bg-[#f3f4f6]"
                        >
                          <PencilIcon className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewUser?.(user)}
                          aria-label={`View ${user.name}'s account`}
                          className="flex size-7 items-center justify-center rounded-md text-[#6a7282] hover:bg-[#f3f4f6]"
                        >
                          <EyeIcon className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-[#f3f4f6] bg-[#f9fafb] px-5 py-3">
        <p className="text-xs text-[#99a1af]">
          Showing <span className="font-semibold text-[#4a5565]">{users.length}</span> of{' '}
          <span className="font-semibold text-[#4a5565]">{total}</span> users
        </p>
        {canShowMore ? (
          <button
            type="button"
            onClick={onShowMore}
            className="flex items-center gap-1 text-xs font-semibold text-[#c9940a] hover:underline"
          >
            Show More
            <ChevronDownIcon className="size-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
