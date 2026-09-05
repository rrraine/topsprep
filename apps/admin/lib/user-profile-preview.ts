import type { UserManagementRow, UserProfileHeader } from '@topsprep/types';

const STORAGE_KEY_PREFIX = 'topsprep:user-profile-preview:';

/**
 * @description Session-local hand-off of the row a User Management table click already loaded
 * (name/email/program/year/level/activity), read back by the Single User Profile page so its
 * header card shows real identity data immediately instead of blanking out while
 * `userProfileDetailEndpoint` — not built yet — inevitably 404s. Browser-only; never sent
 * anywhere over the network.
 * @param user - The clicked row, saved right before navigating to its profile page.
 */
export function saveUserProfilePreview(user: UserManagementRow): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${STORAGE_KEY_PREFIX}${user.id}`, JSON.stringify(user));
  } catch {
    // Unavailable in some private-browsing contexts — the preview is a nice-to-have, not required.
  }
}

/** @description Reads back a previously-saved preview row, or `null` if none was stored. */
function readUserProfilePreviewRow(userId: string): UserManagementRow | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as UserManagementRow) : null;
  } catch {
    return null;
  }
}

/**
 * @description Builds a `UserProfileHeader` from a saved preview row. Fields the list table never
 * carried (student id, enrollment date, suspension status) fall back to placeholders — this is
 * about not blanking out identity we already know, not fabricating performance data.
 * @param userId - The student's id, from the `/user-management/[userId]` route param.
 */
export function readUserProfilePreviewHeader(userId: string): UserProfileHeader | null {
  const row = readUserProfilePreviewRow(userId);
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    studentId: '—',
    program: row.program,
    year: row.year,
    level: row.level,
    status: 'active',
    enrolledLabel: '—',
    lastActiveLabel: row.lastActiveLabel,
  };
}
