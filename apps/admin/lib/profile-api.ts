import type {
  AdminAccountDetails,
  AdminActiveSession,
  AdminNotificationPreference,
  AdminProfileAccount,
  AdminProfileOverview,
  AdminSecurityInfo,
  AuthSession,
  ChangePasswordRequest,
  UpdateAdminProfileRequest,
} from '@topsprep/types';
import { authHeader, setAccessToken } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  ADMIN_PROFILE_ENDPOINT,
  ADMIN_PROFILE_NOTIFICATIONS_ENDPOINT,
  ADMIN_PROFILE_PASSWORD_ENDPOINT,
  ADMIN_PROFILE_SECURITY_ENDPOINT,
  ADMIN_PROFILE_SESSIONS_ENDPOINT,
  type AdminNotificationPreferenceDefinition,
} from '../app/constants/profile.constant';
import { API_BASE_URL } from './env';

const EMPTY_ACCOUNT: AdminProfileAccount = {
  fullName: '',
  firstName: '',
  lastName: '',
  email: '',
  role: 'ADMIN',
  phoneNumber: '',
  department: '',
  avatarInitials: '',
};

const EMPTY_ACCOUNT_DETAILS: AdminAccountDetails = {
  accountType: '',
  memberSince: '',
  lastLogin: '',
};

const EMPTY_SECURITY: AdminSecurityInfo = {
  twoFactorEnabled: false,
  activeSessions: [],
};

/**
 * @description Narrows an unknown JSON value to a typed `AdminProfileOverview`, defaulting any
 * missing or malformed field to its empty shape. Keeps the page free of shape checks — every tab
 * can assume its section of the overview is always present and renders its own fallback copy for
 * whichever individual fields come back empty.
 * @param raw - The parsed JSON body of the admin profile response.
 */
function mapProfileOverviewResponse(raw: unknown): AdminProfileOverview {
  const body = (raw ?? {}) as Partial<AdminProfileOverview>;
  const account = (body.account ?? {}) as Partial<AdminProfileAccount>;
  const accountDetails = (body.accountDetails ?? {}) as Partial<AdminAccountDetails>;
  const security = (body.security ?? {}) as Partial<AdminSecurityInfo>;

  return {
    account: {
      fullName: account.fullName ?? EMPTY_ACCOUNT.fullName,
      firstName: account.firstName ?? EMPTY_ACCOUNT.firstName,
      lastName: account.lastName ?? EMPTY_ACCOUNT.lastName,
      email: account.email ?? EMPTY_ACCOUNT.email,
      role: account.role ?? EMPTY_ACCOUNT.role,
      phoneNumber: account.phoneNumber ?? EMPTY_ACCOUNT.phoneNumber,
      department: account.department ?? EMPTY_ACCOUNT.department,
      avatarInitials: account.avatarInitials ?? EMPTY_ACCOUNT.avatarInitials,
    },
    accountDetails: {
      accountType: accountDetails.accountType ?? EMPTY_ACCOUNT_DETAILS.accountType,
      memberSince: accountDetails.memberSince ?? EMPTY_ACCOUNT_DETAILS.memberSince,
      lastLogin: accountDetails.lastLogin ?? EMPTY_ACCOUNT_DETAILS.lastLogin,
    },
    security: {
      twoFactorEnabled: security.twoFactorEnabled ?? EMPTY_SECURITY.twoFactorEnabled,
      activeSessions: Array.isArray(security.activeSessions)
        ? (security.activeSessions as AdminActiveSession[])
        : EMPTY_SECURITY.activeSessions,
    },
    notificationPreferences: Array.isArray(body.notificationPreferences)
      ? (body.notificationPreferences as AdminNotificationPreference[])
      : [],
  };
}

/**
 * @description Fetches the Admin profile overview (Account, Security, and Notifications tab data)
 * from the backend. Never throws on a missing/malformed payload — callers get an all-empty
 * `AdminProfileOverview` instead, so the page can render its own fallback copy per field. Still
 * throws on a network failure or non-OK response, since those are distinct from "the backend has
 * no profile data yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchAdminProfile(signal?: AbortSignal): Promise<AdminProfileOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${ADMIN_PROFILE_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch admin profile: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapProfileOverviewResponse(raw);
}

/**
 * @description Fills in the four fixed Notifications tab rows
 * (`ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS`) from the fetched overview's
 * `notificationPreferences` array, matched by `id`. A definition with no matching entry defaults
 * to `enabled: false` — so the tab always shows all four rows, each falling back independently
 * rather than as one combined empty state.
 * @param definitions - The fixed row shells (label/description), in display order.
 * @param preferences - The live preference rows from the overview response, if any.
 */
export function mergeAdminNotificationPreferences(
  definitions: AdminNotificationPreferenceDefinition[],
  preferences: AdminNotificationPreference[],
): AdminNotificationPreference[] {
  const byId = new Map(preferences.map((preference) => [preference.id, preference]));

  return definitions.map((definition) => {
    const match = byId.get(definition.id);
    return {
      id: definition.id,
      label: definition.label,
      description: definition.description,
      enabled: match?.enabled ?? false,
    };
  });
}

/**
 * @description Submits the editable Account tab fields (First Name, Last Name, Email, Phone Number) to the
 * backend. Throws on any non-OK response — the caller (`ProfileHeaderCard`'s Save Changes flow)
 * decides whether to still apply the edit locally when the request fails.
 */
export async function updateAdminProfile(
  payload: UpdateAdminProfileRequest,
  signal?: AbortSignal,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${ADMIN_PROFILE_ENDPOINT}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to update admin profile: ${response.status}`);
  }
}

/**
 * @description Submits a Change Password form to `POST /auth/change-password` and stores the new
 * access token it returns — the backend revokes every older token on a password change, so
 * keeping the old one would sign the admin out on their next request. Uses plain `fetch`, not
 * `authorizedFetch`, same as the Student app: a wrong current password is a 401, which must show
 * an error on the form, not sign the admin out. Throws on any non-OK response.
 */
export async function changeAdminPassword(
  payload: ChangePasswordRequest,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${ADMIN_PROFILE_PASSWORD_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to update password: ${response.status}`);
  }

  const session = (await response.json()) as Partial<AuthSession>;
  if (typeof session.accessToken === 'string') setAccessToken(session.accessToken);
}

/** @description Enables/disables the Authenticator App 2FA method. Throws on any non-OK response. */
export async function updateAdminTwoFactor(enabled: boolean, signal?: AbortSignal): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${ADMIN_PROFILE_SECURITY_ENDPOINT}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ twoFactorEnabled: enabled }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to update two-factor authentication: ${response.status}`);
  }
}

/** @description Revokes one Active Sessions entry by id. Throws on any non-OK response. */
export async function revokeAdminSession(sessionId: string, signal?: AbortSignal): Promise<void> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${ADMIN_PROFILE_SESSIONS_ENDPOINT}/${sessionId}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: { ...authHeader() },
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to revoke session: ${response.status}`);
  }
}

/** @description Submits the full Notifications tab preference set. Throws on any non-OK response. */
export async function updateAdminNotificationPreferences(
  preferences: AdminNotificationPreference[],
  signal?: AbortSignal,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${ADMIN_PROFILE_NOTIFICATIONS_ENDPOINT}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ preferences }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to update notification preferences: ${response.status}`);
  }
}
