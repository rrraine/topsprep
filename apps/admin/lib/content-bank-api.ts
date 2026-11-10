import type {
  ContentBankItem,
  ContentBankItemDetail,
  ContentBankListResponse,
  ContentBankStatus,
  CreateContentBankItemInput,
  ImportContentBankItemsResponse,
  SyllabusTaxonomyDomain,
  UpdateContentBankItemStatusResponse,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  CONTENT_BANK_FETCH_PAGE_SIZE,
  CONTENT_BANK_ITEMS_ENDPOINT,
} from '../app/constants/content-bank.constant';
import { API_BASE_URL } from './env';

const CONTENT_BANK_TAXONOMY_ENDPOINT = '/admin/content-bank/taxonomy';

const EMPTY_RESPONSE: ContentBankListResponse = { items: [], total: 0 };

/**
 * @description Narrows an unknown JSON value to a typed `ContentBankListResponse`, defaulting a
 * missing/malformed `items` array to empty and a missing/malformed `total` to 0. Keeps the table
 * free of shape checks — it can always assume `items` is an array and render its own empty state.
 * @param raw - The parsed JSON body of the Content Bank list response.
 */
function mapContentBankListResponse(raw: unknown): ContentBankListResponse {
  const body = (raw ?? {}) as Partial<ContentBankListResponse>;
  return {
    items: Array.isArray(body.items) ? (body.items as ContentBankItem[]) : EMPTY_RESPONSE.items,
    total: typeof body.total === 'number' ? body.total : EMPTY_RESPONSE.total,
  };
}

/**
 * @description Fetches one page of the Content Bank item list. Never throws on a
 * missing/malformed payload — returns an all-empty `ContentBankListResponse` instead. Still throws
 * on a network failure or non-OK response.
 * @param page - 1-based page number.
 * @param signal - Optional `AbortSignal` to cancel the request.
 */
async function fetchContentBankItemsPage(
  page: number,
  signal?: AbortSignal,
): Promise<ContentBankListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(CONTENT_BANK_FETCH_PAGE_SIZE),
  });
  const response = await authorizedFetch(
    `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}?${params.toString()}`,
    {
      credentials: 'include',
      headers: { ...authHeader() },
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch Content Bank items: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapContentBankListResponse(raw);
}

/**
 * @description Fetches the whole Content Bank, a page at a time, so the page's client-side
 * search, filters and "Show More" cover every item rather than only the newest page. Stops at
 * `total` or at the first empty page (the backend only merges its newest 1000 rows per table, so
 * rows past that never come back). Never throws on a missing/malformed payload — callers get an
 * all-empty `ContentBankListResponse` instead, so the table can render its empty state. Still
 * throws on a network failure or non-OK response, since those are distinct from "the backend has
 * no items yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchContentBankItems(
  signal?: AbortSignal,
): Promise<ContentBankListResponse> {
  const first = await fetchContentBankItemsPage(1, signal);
  const items = [...first.items];
  let page = 1;
  while (items.length < first.total) {
    page += 1;
    const next = await fetchContentBankItemsPage(page, signal);
    if (next.items.length === 0) break;
    items.push(...next.items);
  }
  return { items, total: first.total };
}

/**
 * @description Submits a newly-authored item to the Content Bank list endpoint. Throws on any
 * non-OK response — the Add Question modal's caller decides what that means for the UI (currently:
 * show the failure confirmation and let the admin retry).
 */
export async function createContentBankItem(
  payload: CreateContentBankItemInput,
  signal?: AbortSignal,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to create Content Bank item: ${response.status}`);
  }
}

/**
 * @description Fetches the full Domain → Section → Subsection → Topic tree backing the Add
 * Question modal's cascading selector. Returns an empty array on any failure (network, non-OK
 * response, or a malformed body) — the modal falls back to a disabled/empty selector rather than
 * crashing the whole Content Bank page over one failed fetch.
 */
export async function fetchSyllabusTaxonomy(
  signal?: AbortSignal,
): Promise<SyllabusTaxonomyDomain[]> {
  try {
    const response = await authorizedFetch(`${API_BASE_URL}${CONTENT_BANK_TAXONOMY_ENDPOINT}`, {
      credentials: 'include',
      headers: { ...authHeader() },
      signal,
    });
    if (!response.ok) return [];
    const raw: unknown = await response.json();
    return Array.isArray(raw) ? (raw as SyllabusTaxonomyDomain[]) : [];
  } catch {
    return [];
  }
}

/**
 * A failed Content Bank request, carrying the server's own message when it sent one (e.g. "Students
 * have already answered this question, so it can't be deleted.") so the UI can show the real reason.
 */
export class ContentBankRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ContentBankRequestError';
  }
}

/** @description Throws a `ContentBankRequestError` for a non-OK response, preferring the body's
 *  `message` (a NestJS exception) over a generic `fallback`. */
async function throwUnlessOk(response: Response, fallback: string): Promise<void> {
  if (response.ok) return;
  let message = fallback;
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body.message === 'string' && body.message.trim()) message = body.message;
  } catch {
    // Not JSON: keep the fallback.
  }
  throw new ContentBankRequestError(response.status, message);
}

const itemUrl = (id: string): string =>
  `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}/${encodeURIComponent(id)}`;

/**
 * @description Fetches one question in full (every answer key, plus the status moves and delete
 * this admin is allowed) for the View question modal.
 * @param id - The item's id from the table.
 * @param signal - Optional `AbortSignal`, e.g. when the modal closes mid-request.
 */
export async function fetchContentBankItem(
  id: string,
  signal?: AbortSignal,
): Promise<ContentBankItemDetail> {
  const response = await authorizedFetch(itemUrl(id), {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  await throwUnlessOk(response, "Couldn't load this question.");
  return (await response.json()) as ContentBankItemDetail;
}

/**
 * @description Moves a question to another status. Publishing an Under review question is an
 * approval and returns a new id (the live item), so callers should use the returned `id` from then on.
 */
export async function updateContentBankItemStatus(
  id: string,
  status: ContentBankStatus,
): Promise<UpdateContentBankItemStatusResponse> {
  const response = await authorizedFetch(`${itemUrl(id)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ status }),
  });
  await throwUnlessOk(response, "Couldn't change this question's status.");
  return (await response.json()) as UpdateContentBankItemStatusResponse;
}

/**
 * @description Permanently deletes a question. Throws a `ContentBankRequestError` with the
 * server's reason when it can't be deleted (409: already answered or on a Mock Exam paper).
 */
export async function deleteContentBankItem(id: string): Promise<void> {
  const response = await authorizedFetch(itemUrl(id), {
    method: 'DELETE',
    credentials: 'include',
    headers: { ...authHeader() },
  });
  await throwUnlessOk(response, "Couldn't delete this question.");
}

/**
 * @description Imports already-validated CSV rows in one request, so the other admins get one
 * notification for the whole file. Rows are saved one by one server-side; `failed` lists the
 * 1-based rows that didn't make it and why.
 */
export async function importContentBankItems(
  items: CreateContentBankItemInput[],
): Promise<ImportContentBankItemsResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}/import`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ items }),
  });
  await throwUnlessOk(response, "Couldn't import these questions.");
  return (await response.json()) as ImportContentBankItemsResponse;
}
