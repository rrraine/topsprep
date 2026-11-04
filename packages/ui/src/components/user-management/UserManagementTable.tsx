import type { UserManagementRow } from '@topsprep/types';
import {
  USER_LEVEL_META,
  USER_MANAGEMENT_TOGGLEABLE_COLUMNS,
} from '../../constants/user-management.constant';
import { DashboardEmptyState } from '../dashboard/DashboardEmptyState';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { PencilIcon } from '../icons/PencilIcon';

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
  /** Called when the Edit action is clicked — doesn't fire from a row click, only the pencil icon. */
  onEditUser?: (user: UserManagementRow) => void;
  /** Called when a row (or its eye icon) is clicked — e.g. navigate to the Single User Profile page. */
  onViewUser?: (user: UserManagementRow) => void;
  onShowMore?: () => void;
  className?: string;
}

/**
 * @description The User Management table card: a sticky-header table that scrolls both
 * vertically and horizontally within its own bounded region (the page never scrolls from
 * interacting with it) plus a pinned "Showing X of Y" / "Show More" footer. Renders a skeleton
 * while loading and an empty state when `users` is empty. Clicking anywhere on a row (not just the
 * eye icon) fires `onViewUser`, since the row itself has no other purpose once rendered.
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
      className={`flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-pb-border bg-pb-surface ${className}`}
    >
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <table className="w-full min-w-[760px] table-auto border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-pb-surface-3">
            <tr className="text-xs font-semibold text-pb-ink">
              {visibleColumns.map((column) => (
                <th
                  key={column.id}
                  className="px-4 py-3.5 font-semibold whitespace-nowrap first:pl-5"
                >
                  {column.label}
                </th>
              ))}
              <th className="px-4 py-3.5 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
                <tr key={index} className="border-b border-pb-divider">
                  {Array.from({ length: columnCount }).map((__, cellIndex) => (
                    <td key={cellIndex} className="px-4 py-4">
                      <div className="h-4 w-full max-w-[140px] animate-pulse rounded bg-pb-surface-3" />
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
                const levelMeta = user.level !== null ? USER_LEVEL_META[user.level] : null;

                return (
                  <tr
                    key={user.id}
                    onClick={() => onViewUser?.(user)}
                    className="cursor-pointer border-b border-pb-divider transition-colors duration-200 hover:bg-pb-surface-2"
                  >
                    {visibleColumnIds.includes('name') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pb-green-50 text-[10px] font-bold text-pb-green-700">
                            {getInitials(user.name)}
                          </span>
                          <span className="text-sm font-medium text-pb-ink">{user.name}</span>
                        </div>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('email') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-pb-muted">
                        {user.email}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('program') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-pb-muted">
                        {user.program}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('year') ? (
                      <td className="px-4 py-3 align-middle text-xs whitespace-nowrap text-pb-muted">
                        {user.year || <span className="text-pb-faint italic">—</span>}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('level') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        {levelMeta ? (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${levelMeta.classes}`}
                          >
                            {levelMeta.label}
                          </span>
                        ) : (
                          <span className="text-pb-faint italic">—</span>
                        )}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('lastActive') ? (
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${
                              user.isRecentlyActive ? 'bg-pb-green-500' : 'bg-pb-border-strong'
                            }`}
                          />
                          <span className="text-xs text-pb-muted">{user.lastActiveLabel}</span>
                        </div>
                      </td>
                    ) : null}
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditUser?.(user);
                          }}
                          aria-label={`Edit ${user.name}`}
                          className="pb-hit flex size-8 items-center justify-center rounded-full transition-colors duration-200 text-pb-muted hover:bg-pb-surface-3"
                        >
                          <PencilIcon className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onViewUser?.(user);
                          }}
                          aria-label={`View ${user.name}'s account`}
                          className="pb-hit flex size-8 items-center justify-center rounded-full transition-colors duration-200 text-pb-muted hover:bg-pb-surface-3"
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

      <div className="flex shrink-0 items-center justify-between border-t border-pb-divider bg-pb-surface px-5 py-3">
        <p className="text-xs text-pb-muted">
          Showing <span className="font-semibold text-pb-ink">{users.length}</span> of{' '}
          <span className="font-semibold text-pb-ink">{total}</span> users
        </p>
        {canShowMore ? (
          <button
            type="button"
            onClick={onShowMore}
            className="pb-hit flex items-center gap-1 text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700"
          >
            Show More
            <ChevronDownIcon className="size-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
