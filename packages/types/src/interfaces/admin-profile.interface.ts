import type { Role } from '../types/role.type.js';

/** Editable + display identity fields shown in the Account tab and the shared profile header. */
export interface AdminProfileAccount {
  /** Display name — `firstName + ' ' + lastName`, for the header card. */
  fullName: string;
  /** Empty string when not on record. */
  firstName: string;
  /** Empty string when not on record. */
  lastName: string;
  email: string;
  role: Role;
  phoneNumber: string;
  /** Shown as a secondary badge in the header card, e.g. "College of Information Technology". */
  department: string;
  avatarInitials: string;
}

/** Static, non-editable account metadata shown in the Account tab's Account Details row. */
export interface AdminAccountDetails {
  accountType: string;
  /** Pre-formatted display date, e.g. "Jan 15, 2024". Empty string when not on record. */
  memberSince: string;
  /** Pre-formatted display date, e.g. "Aug 24, 2026". Empty string when not on record. */
  lastLogin: string;
}

/** One browser/device session in the Security tab's Active Sessions list. */
export interface AdminActiveSession {
  id: string;
  /** e.g. "Chrome on macOS". */
  device: string;
  /** e.g. "Cebu City, PH". */
  location: string;
  /** Pre-formatted relative time, e.g. "Now", "2 days ago". */
  lastActiveLabel: string;
  isCurrent: boolean;
}

export interface AdminSecurityInfo {
  twoFactorEnabled: boolean;
  activeSessions: AdminActiveSession[];
}

/** One toggleable row in the Notifications tab. */
export interface AdminNotificationPreference {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}

/** Full Admin Profile page payload — Account, Security, and Notifications tabs combined. */
export interface AdminProfileOverview {
  account: AdminProfileAccount;
  accountDetails: AdminAccountDetails;
  security: AdminSecurityInfo;
  notificationPreferences: AdminNotificationPreference[];
}

/** Request payload for updating the editable Account tab fields. */
export interface UpdateAdminProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

/** Request payload for the Change Password form. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}
