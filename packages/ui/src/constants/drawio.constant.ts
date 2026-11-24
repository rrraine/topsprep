import type { PracticalKindValue } from '@topsprep/types';

/** The only origin we accept messages from and post messages to (embed mode is only supported here). */
export const DRAWIO_ORIGIN = 'https://embed.diagrams.net';

/** Library used when a task kind has no library of its own. Verified draw.io id. */
export const DRAWIO_DEFAULT_LIBS = 'uml';

/**
 * draw.io shape-library ids (the `libs` URL parameter; several would be joined with `;`) per
 * diagram kind. Kinds not listed fall back to `DRAWIO_DEFAULT_LIBS`.
 */
export const DRAWIO_LIBS_BY_KIND: Partial<Record<PracticalKindValue, string>> = {
  USE_CASE: 'uml',
  CLASS: 'uml',
  SEQUENCE: 'uml',
  ACTIVITY: 'uml',
  STATE: 'uml',
  ERD: 'er',
  FLOWCHART: 'flowchart',
};

/** How long to wait for the editor's `init` event before showing an error with a Retry button. */
export const DRAWIO_INIT_TIMEOUT_MS = 10_000;

/** Wait this long after the last autosave before calling `onChange`. */
export const DRAWIO_CHANGE_DEBOUNCE_MS = 800;

export const DRAWIO_DEFAULT_HEIGHT_PX = 520;
