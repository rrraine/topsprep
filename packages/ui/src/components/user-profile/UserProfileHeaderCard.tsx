import type { UserProfileHeader } from '@topsprep/types';
import { USER_LEVEL_META } from '../../constants/user-management.constant';
import { PencilIcon } from '../icons/PencilIcon';

/** @description Two-letter initials for the avatar, e.g. "Angela Reyes" -> "AR". */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

const STATUS_META: Record<UserProfileHeader['status'], { label: string; classes: string }> = {
  active: { label: 'Active', classes: 'bg-[#fef9eb] text-[#c9940a]' },
  suspended: { label: 'Suspended', classes: 'bg-[#fef2f2] text-[#991b1b]' },
};

export interface UserProfileHeaderCardProps {
  header: UserProfileHeader;
  onEdit?: () => void;
}

/**
 * @description Single User Profile's header card: avatar, name, a "·"-separated identity line
 * (email, student id, program, year), Level/status badges, an enrollment/last-active note, and an
 * Edit action. Wraps onto multiple lines at narrow widths instead of overflowing.
 * @param props - The student's header fields and the Edit button's click handler.
 */
export function UserProfileHeaderCard({
  header,
  onEdit,
}: UserProfileHeaderCardProps): React.JSX.Element {
  const levelMeta = header.level !== null ? USER_LEVEL_META[header.level] : null;
  const statusMeta = STATUS_META[header.status];
  const identityParts = [header.email, header.studentId, header.program, header.year].filter(
    (part) => part.trim().length > 0,
  );

  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border border-[#f3f4f6] bg-white p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#fef9eb] text-base font-bold text-[#c9940a]">
          {getInitials(header.name)}
        </span>
        <div className="min-w-0">
          <p className="font-heading text-lg font-bold text-[#101828]">{header.name}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-[#99a1af]">
            {identityParts.map((part, index) => (
              <span key={index} className="flex items-center gap-x-3">
                {index > 0 ? <span aria-hidden="true">·</span> : null}
                {part}
              </span>
            ))}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {levelMeta ? (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${levelMeta.classes}`}
              >
                {levelMeta.label}
              </span>
            ) : null}
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.classes}`}
            >
              {statusMeta.label}
            </span>
            <span className="text-xs text-[#99a1af]">
              · Enrolled {header.enrolledLabel} · Last active {header.lastActiveLabel}
            </span>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#f5b731] px-3 py-1.5 text-xs font-medium text-[#101828] hover:brightness-95"
      >
        <PencilIcon className="size-3" />
        Edit
      </button>
    </div>
  );
}
