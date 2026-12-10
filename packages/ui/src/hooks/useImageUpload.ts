import { useState } from 'react';

export interface UseImageUploadResult {
  uploading: boolean;
  /** The most recent upload's failure message, or `null` after a clean run. */
  error: string | null;
  /** Runs `onUpload` for one file, tracking `uploading`/`error` so each call site doesn't repeat
   *  the same try/catch. Resolves to the uploaded file's public URL, or `null` on failure. */
  upload: (file: File) => Promise<string | null>;
}

/**
 * @description Shared uploading/error state for a context-image file picker (`AddQuestionModal`,
 * `PreviewSettingsForm`) — each still renders its own file input to match its own styling, this
 * just avoids duplicating the state machine around `onUpload` (e.g. a Content Bank image's
 * server-side B2 upload, done by the caller's own API-client function).
 * @param onUpload - Uploads one file and resolves to its public URL, or throws/rejects on failure.
 */
export function useImageUpload(onUpload: (file: File) => Promise<string>): UseImageUploadResult {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File): Promise<string | null> {
    setUploading(true);
    setError(null);
    try {
      return await onUpload(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
      return null;
    } finally {
      setUploading(false);
    }
  }

  return { uploading, error, upload };
}
