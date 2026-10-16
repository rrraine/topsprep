'use client';

import type { AdminProfileOverview } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS } from '../../app/constants/profile.constant';
import { fetchAdminProfile, mergeAdminNotificationPreferences } from '../profile-api';

export interface UseAdminProfileResult {
  data: AdminProfileOverview | null;
  isLoading: boolean;
  error: Error | null;
}

const EMPTY_OVERVIEW: AdminProfileOverview = {
  account: {
    fullName: '',
    firstName: '',
    lastName: '',
    email: '',
    role: 'ADMIN',
    phoneNumber: '',
    department: '',
    avatarInitials: '',
  },
  accountDetails: { accountType: '', memberSince: '', lastLogin: '' },
  security: { twoFactorEnabled: false, activeSessions: [] },
  notificationPreferences: mergeAdminNotificationPreferences(
    ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS,
    [],
  ),
};

/**
 * @description Loads the Admin profile overview once on mount. Exposes `isLoading` for a
 * per-section skeleton and `error` for a network/server failure — in the error case `data` still
 * resolves to an empty overview (with all four Notifications rows present but disabled) so every
 * tab can fall back to its own "no data yet" state instead of the whole page breaking.
 * `notificationPreferences` is always merged against the fixed row definitions, success or not,
 * so the tab never shows a partial or reordered list.
 */
export function useAdminProfile(): UseAdminProfileResult {
  const [data, setData] = useState<AdminProfileOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminProfile(controller.signal)
      .then((overview) => {
        setData({
          ...overview,
          notificationPreferences: mergeAdminNotificationPreferences(
            ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS,
            overview.notificationPreferences,
          ),
        });
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load profile'));
        setData(EMPTY_OVERVIEW);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, isLoading, error };
}
