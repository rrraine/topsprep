import type {
  CreateUserInput,
  UserManagementListResponse,
  UserManagementRow,
  UserManagementStats,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { USER_MANAGEMENT_LIST_ENDPOINT } from '../app/constants/user-management.constant';
import { API_BASE_URL } from './env';

const EMPTY_RESPONSE: UserManagementListResponse = {
  users: [],
  total: 0,
  stats: { totalUsers: 0, activeLast48h: 0 },
};

/**
 * @description Narrows an unknown JSON value to a typed `UserManagementListResponse`, defaulting
 * a missing/malformed `users` array to empty and missing/malformed `total`/`stats` fields to 0.
 * Keeps the page free of shape checks — it can always assume `users` is an array and `stats`
 * fields are numbers.
 * @param raw - The parsed JSON body of the User Management list response.
 */
function mapUserManagementListResponse(raw: unknown): UserManagementListResponse {
  const body = (raw ?? {}) as Partial<UserManagementListResponse>;
  const stats = (body.stats ?? {}) as Partial<UserManagementStats>;
  return {
    users: Array.isArray(body.users) ? (body.users as UserManagementRow[]) : EMPTY_RESPONSE.users,
    total: typeof body.total === 'number' ? body.total : EMPTY_RESPONSE.total,
    stats: {
      totalUsers: typeof stats.totalUsers === 'number' ? stats.totalUsers : 0,
      activeLast48h: typeof stats.activeLast48h === 'number' ? stats.activeLast48h : 0,
    },
  };
}

/**
 * @description Fetches the User Management list from the backend. Never throws on a
 * missing/malformed payload — callers get an all-empty `UserManagementListResponse` instead, so
 * the page can render its empty state. Still throws on a network failure or non-OK response,
 * since those are distinct from "the backend has no users yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchUserManagementList(
  signal?: AbortSignal,
): Promise<UserManagementListResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}${USER_MANAGEMENT_LIST_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch User Management list: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapUserManagementListResponse(raw);
}

/**
 * @description Submits a newly-created account from the Add User modal. Throws on any non-OK
 * response — the modal's caller decides what that means for the UI (currently: show it inline as
 * a submit error and let the admin retry), since `USER_MANAGEMENT_LIST_ENDPOINT` has no POST
 * handler yet either.
 */
export async function createUser(payload: CreateUserInput, signal?: AbortSignal): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${USER_MANAGEMENT_LIST_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to create user: ${response.status}`);
  }
}
