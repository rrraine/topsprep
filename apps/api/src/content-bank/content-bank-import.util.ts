import { createHash } from 'node:crypto';

/** Plain-language reason shown when an Admin reviewer's CSV/XLSX row would create a question
 *  straight as Published — shared so the bulk-import path and the single Add Question path raise
 *  the identical message. */
export const PUBLISH_REQUIRES_ADMIN_MESSAGE =
  'Admin reviewers can add questions as Draft or Under review only';

/**
 * @description Turns an admin's own `importKey` (a short id they choose for one row of their own
 * CSV/XLSX file — a row number is enough) into a stable `Question.id`, so re-importing the same
 * file updates that row instead of creating a duplicate — same technique
 * `packages/db/src/import-pebble-question-bank.ts`'s `deterministicUuid` uses for its own
 * placeholder-id-keyed re-imports. Scoped to `authorId`: two different admins picking the same key
 * text in their own files (e.g. both using `"1"`) never collide on the same real question — only
 * the same admin re-using the same key, in a later import, maps back to the same row. Not a real
 * RFC 4122 v5 UUID (no extra dependency needed), but deterministic and collision-safe enough for
 * this purpose.
 * @param authorId - Who is importing — the deterministic id is only stable for re-imports by this
 * same admin.
 * @param importKey - The row's own key, as given in the file's `importKey` column.
 */
export function deterministicImportId(authorId: string, importKey: string): string {
  const hex = createHash('sha1')
    .update(`content-bank-import:${authorId}:${importKey}`)
    .digest('hex')
    .slice(0, 32);
  const bytes = hex.match(/.{2}/g)!;
  bytes[6] = ((parseInt(bytes[6]!, 16) & 0x0f) | 0x50).toString(16).padStart(2, '0'); // version 5
  bytes[8] = ((parseInt(bytes[8]!, 16) & 0x3f) | 0x80).toString(16).padStart(2, '0'); // variant
  const joined = bytes.join('');
  return `${joined.slice(0, 8)}-${joined.slice(8, 12)}-${joined.slice(12, 16)}-${joined.slice(16, 20)}-${joined.slice(20, 32)}`;
}
