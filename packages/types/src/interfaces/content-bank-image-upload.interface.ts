/**
 * Content Bank image uploads (context blocks, `PracticeItemContext`'s `'image'` variant). An admin
 * picks a file in the Admin app, which `POST`s it (multipart) to this API; the API forwards the
 * bytes to Backblaze B2 server-side and returns the resulting public URL —
 * `content-bank/`'s `AdminContentBankService` stores it as `ContextBlockImage.imagePath` exactly
 * like a hand-typed URL. Bytes pass through the API rather than a presigned direct-to-B2 upload:
 * B2's dashboard CORS presets only cover download operations, not browser-initiated uploads, and
 * a custom rule that does needs Backblaze's CLI — a server-to-server call sidesteps CORS (and that
 * extra tooling dependency) entirely, and it keeps uploads and reads (`StorageController`'s proxy)
 * on the same "goes through the API" shape.
 */

/** Allowed image MIME types — the ones browsers commonly export, and that B2 serves back to a
 *  student's `<img>` without any transcoding step. */
export const CONTENT_BANK_IMAGE_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;
export type ContentBankImageContentType = (typeof CONTENT_BANK_IMAGE_CONTENT_TYPES)[number];

/** Largest file the Admin app will offer to upload — enforced both client-side (instant feedback)
 *  and server-side (Multer's file-size limit; the real boundary, since a client check alone is
 *  never trustworthy). */
export const CONTENT_BANK_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Response of `POST /admin/content-bank/images` (multipart, field name `file`) — the public URL
 *  to save as the context block's `imageUrl`. */
export interface UploadContentBankImageResponse {
  publicUrl: string;
}
