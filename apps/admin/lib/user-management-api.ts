import type {
  CreateUserInput,
  UserManagementListResponse,
  UserManagementRow,
  UserManagementStats,
} from '@topsprep/types';
import { readApiErrorBody } from '@topsprep/ui/api-error';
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
 * @description Maps a failed `POST /admin/users` to copy the Add User modal can show as-is. A 400
 * carries class-validator messages (`message` is a string or string array) — matched by field,
 * the same approach as the Student sign-up form's `toAuthErrorMessage`.
 * @param response - The non-OK response.
 */
async function toCreateUserErrorMessage(response: Response): Promise<string> {
  if (response.status === 409) return 'An account with this email already exists.';
  if (response.status === 403) return "You don't have permission to create accounts.";
  if (response.status === 400) {
    const body = await readApiErrorBody(response);
    const message = (
      Array.isArray(body?.message) ? body.message.join(' ') : String(body?.message ?? '')
    ).toLowerCase();
    if (message.includes('password')) {
      return 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.';
    }
    if (message.includes('email')) return 'Please enter a valid email address.';
    if (message.includes('firstname')) return 'Please enter a first name.';
    if (message.includes('lastname')) return 'Please enter a last name.';
    return 'Please check the details and try again.';
  }
  return 'Could not create the account. Please try again.';
}

/**
 * @description Submits a newly-created account from the Add User modal (`POST /admin/users`).
 * Throws an `Error` whose message is user-facing (see `toCreateUserErrorMessage`) — the modal
 * shows it inline and lets the admin retry.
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
    throw new Error(await toCreateUserErrorMessage(response));
  }
}
