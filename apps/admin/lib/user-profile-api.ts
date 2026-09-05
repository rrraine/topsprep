import type { UserProfileDetail } from '@topsprep/types';
import { userProfileDetailEndpoint } from '../app/constants/user-management.constant';
import { API_BASE_URL } from './env';

/**
 * @description Fetches one student's Single User Profile detail from the backend. Never throws
 * on a missing/malformed payload shape — callers only ever get back what the backend actually
 * sent, narrowed to the expected type; the page decides how to render an incomplete/absent
 * payload. Still throws on a network failure or non-OK response (currently always, since
 * `userProfileDetailEndpoint` isn't built yet), since that's distinct from "the backend has
 * nothing to report yet".
 * @param userId - The student's id, from the `/user-management/[userId]` route param.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchUserProfileDetail(
  userId: string,
  signal?: AbortSignal,
): Promise<UserProfileDetail> {
  const response = await fetch(`${API_BASE_URL}${userProfileDetailEndpoint(userId)}`, {
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch user profile ${userId}: ${response.status}`);
  }

  return (await response.json()) as UserProfileDetail;
}
