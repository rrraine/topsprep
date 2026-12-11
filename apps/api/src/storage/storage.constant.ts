import type { ContentBankImageContentType } from '@topsprep/types';

/** File extension to store the object under, so the key looks like a normal image filename. */
export const CONTENT_BANK_IMAGE_EXTENSION_BY_CONTENT_TYPE: Record<
  ContentBankImageContentType,
  string
> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/** `StorageController`'s own route (Nest's global `api/v1` prefix from `main.ts` is applied on
 *  top of this, not included here). `StorageService` hardcodes that same `/api/v1/` prefix when
 *  building a `publicUrl` — matching `GOOGLE_OAUTH_CALLBACK_URL`'s default and
 *  `REFRESH_TOKEN_COOKIE_PATH`, the only two other places this app already does the same thing —
 *  so the two can't drift apart independently; a path typo would show up as a 404 immediately. */
export const CONTENT_BANK_IMAGE_CONTROLLER_PATH = 'images/content-bank';
