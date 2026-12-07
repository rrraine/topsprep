import {
  CONTENT_BANK_IMAGE_CONTENT_TYPES,
  CONTENT_BANK_IMAGE_MAX_BYTES,
  type BulkContentBankResponse,
  type ContentBankImageContentType,
  type ContentBankItem,
  type ContentBankItemDetail,
  type ContentBankListResponse,
  type ContentBankSort,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type ImportContentBankItemsResponse,
  type SyllabusTaxonomyDomain,
  type UpdateContentBankItemStatusResponse,
  type UploadContentBankImageResponse,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  CONTENT_BANK_ITEMS_ENDPOINT,
  CONTENT_BANK_PAGE_SIZE,
  CONTENT_BANK_SORT_FIELD_BY_COLUMN,
  PRACTICAL_FILTER_ANY,
} from '../app/constants/content-bank.constant';
import { API_BASE_URL } from './env';

const CONTENT_BANK_TAXONOMY_ENDPOINT = '/admin/content-bank/taxonomy';
const CONTENT_BANK_IMAGES_ENDPOINT = '/admin/content-bank/images';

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

/** What the Content Bank list is asking the server for. */
export interface ContentBankListParams {
  /** 1-based page number. */
  page: number;
  search: string;
  /** Selected filter values by group id (`topic`, `domain`, `type`, `status`, `practical`). */
  filters: Record<string, string[]>;
  sort: ContentBankSort;
}

/**
 * @description Builds the list endpoint's query string: repeated params for multi-value filters,
 * the search term, and the sort. Exported so it can be tested without a network.
 */
export function buildContentBankListQuery(params: ContentBankListParams): URLSearchParams {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(CONTENT_BANK_PAGE_SIZE),
  });
  const search = params.search.trim();
  if (search) query.set('search', search);
  for (const key of ['topic', 'domain', 'type', 'status'] as const) {
    for (const value of params.filters[key] ?? []) query.append(key, value);
  }
  if (params.filters.practical?.includes(PRACTICAL_FILTER_ANY)) query.set('practicalKind', 'any');
  const sortBy = CONTENT_BANK_SORT_FIELD_BY_COLUMN[params.sort.columnId];
  if (sortBy) {
    query.set('sortBy', sortBy);
    query.set('sortDir', params.sort.direction);
  }
  return query;
}

/**
 * @description Fetches one page of the Content Bank list: the server applies the search, filters
 * and sort, and `total` is the exact count of matching rows. Never throws on a missing/malformed
 * payload — returns an all-empty `ContentBankListResponse` instead. Still throws on a network
 * failure or non-OK response, since those are distinct from "nothing matches".
 * @param params - The page, search, filters and sort to ask for.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchContentBankItems(
  params: ContentBankListParams,
  signal?: AbortSignal,
): Promise<ContentBankListResponse> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}?${buildContentBankListQuery(params).toString()}`,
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

function isAllowedContentBankImageType(type: string): type is ContentBankImageContentType {
  return (CONTENT_BANK_IMAGE_CONTENT_TYPES as readonly string[]).includes(type);
}

/**
 * @description Uploads a Content Bank context-block image: sends the raw file (multipart) to the
 * API, which forwards it to Backblaze B2 server-side, and resolves to the resulting public URL —
 * ready to save as the context block's `imageUrl`. Throws a message the admin can act on for
 * anything they can fix themselves (wrong file type, too large); any other failure throws its own
 * message.
 */
export async function uploadContentBankContextImage(file: File): Promise<string> {
  if (!isAllowedContentBankImageType(file.type)) {
    throw new Error('Choose a PNG, JPEG, WEBP or GIF image.');
  }
  if (file.size > CONTENT_BANK_IMAGE_MAX_BYTES) {
    throw new Error(
      `Image is too large — keep it under ${Math.floor(CONTENT_BANK_IMAGE_MAX_BYTES / (1024 * 1024))} MB.`,
    );
  }

  const body = new FormData();
  body.append('file', file);

  // No explicit Content-Type header — the browser sets the multipart boundary itself, which a
  // manually-set header would break.
  const response = await authorizedFetch(`${API_BASE_URL}${CONTENT_BANK_IMAGES_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { ...authHeader() },
    body,
  });
  await throwUnlessOk(response, "Couldn't upload this image — try again.");
  const { publicUrl } = (await response.json()) as UploadContentBankImageResponse;
  return publicUrl;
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
 * @description Saves new content for a PUBLISHED question; it stays published. Throws a
 * `ContentBankRequestError` with the server's reason when it can't be saved (e.g. 409: the type
 * can't change once students have answered it).
 */
export async function updatePublishedContentBankItem(
  id: string,
  payload: CreateContentBankItemInput,
): Promise<void> {
  const response = await authorizedFetch(itemUrl(id), {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(payload),
  });
  await throwUnlessOk(response, "Couldn't save your changes.");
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
 * @description Moves several questions to one status in a single request. Each is checked on its
 * own with the same rules as a single move, so the response lists the ones that weren't allowed
 * (and why) instead of failing the whole batch. Throws only when the request itself fails.
 */
export async function bulkUpdateContentBankStatus(
  ids: string[],
  status: ContentBankStatus,
): Promise<BulkContentBankResponse> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}/bulk-status`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ ids, status }),
    },
  );
  await throwUnlessOk(response, "Couldn't change these questions' status.");
  return (await response.json()) as BulkContentBankResponse;
}

/**
 * @description Deletes several questions in a single request. The ones that can't be deleted
 * (already answered, on a Mock Exam paper) come back in `failed` with the reason; the rest are
 * gone for good. Throws only when the request itself fails.
 */
export async function bulkDeleteContentBankItems(ids: string[]): Promise<BulkContentBankResponse> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}/bulk-delete`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ ids }),
    },
  );
  await throwUnlessOk(response, "Couldn't delete these questions.");
  return (await response.json()) as BulkContentBankResponse;
}

/**
 * @description The CSV of every question matching the current search and filters (not just the
 * rows loaded on screen), as a `Blob` ready to download. The server builds it, so it covers the
 * whole matching set.
 * @param params - The search, filters and sort to export; `page` is ignored.
 */
export async function exportContentBankItems(params: ContentBankListParams): Promise<Blob> {
  const query = buildContentBankListQuery(params);
  query.delete('page');
  query.delete('pageSize');
  const response = await authorizedFetch(
    `${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}/export?${query.toString()}`,
    { credentials: 'include', headers: { ...authHeader() } },
  );
  await throwUnlessOk(response, "Couldn't export the Content Bank.");
  return response.blob();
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
