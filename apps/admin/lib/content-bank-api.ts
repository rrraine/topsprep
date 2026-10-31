import type {
  ContentBankItem,
  ContentBankListResponse,
  CreateContentBankItemInput,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { CONTENT_BANK_ITEMS_ENDPOINT } from '../app/constants/content-bank.constant';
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
 * @description Fetches the Content Bank item list from the backend. Never throws on a
 * missing/malformed payload — callers get an all-empty `ContentBankListResponse` instead, so the
 * table can render its empty state. Still throws on a network failure or non-OK response, since
 * those are distinct from "the backend has no items yet".
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchContentBankItems(
  signal?: AbortSignal,
): Promise<ContentBankListResponse> {
  const response = await authorizedFetch(`${API_BASE_URL}${CONTENT_BANK_ITEMS_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Content Bank items: ${response.status}`);
  }

  const raw: unknown = await response.json();
  return mapContentBankListResponse(raw);
}

/**
 * @description Submits a newly-authored item to the Content Bank list endpoint. Throws on any
 * non-OK response — the Add Question modal's caller decides what that means for the UI (currently:
 * show the failure confirmation and let the admin retry), since `content-bank/` has no controller
 * yet (see `CONTENT_BANK_ITEMS_ENDPOINT`'s doc comment) and every submit will fail until it ships.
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
 * @description Fetches the full Area → Section → Subsection → Topic → Subtopic tree backing the
 * Add Question modal's cascading selector. Returns an empty array on any failure (network,
 * non-OK response, or a malformed body) — the modal falls back to a disabled/empty selector
 * rather than crashing the whole Content Bank page over one failed fetch.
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
