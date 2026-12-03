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
  // USE_CASE, CLASS, SEQUENCE, ACTIVITY and STATE have no built-in library: they open with their
  // own custom one (`DRAWIO_CUSTOM_LIB_BY_KIND`), which `buildDrawioEmbedUrl` puts in `libs`.
  ERD: 'er',
  FLOWCHART: 'flowchart',
  // Architecture questions (deployment, component, package, object, timing…) need nodes, servers,
  // databases, clouds and arrows that the UML library alone does not have.
  OTHER_DIAGRAM: 'general;uml;network;arrows2',
};

/**
 * Custom shape library (see `lib/drawio-libraries.ts`) a kind's editor is given inline through
 * draw.io's `configure` message, by library name.
 */
export const DRAWIO_CUSTOM_LIB_BY_KIND: Partial<Record<PracticalKindValue, string>> = {
  USE_CASE: 'use-case',
  CLASS: 'class',
  SEQUENCE: 'sequence',
  ACTIVITY: 'activity',
  STATE: 'state',
};

/** How long to wait for the editor's `init` event before showing an error with a Retry button. */
export const DRAWIO_INIT_TIMEOUT_MS = 10_000;

/** Wait this long after the last autosave before calling `onChange`. */
export const DRAWIO_CHANGE_DEBOUNCE_MS = 800;

export const DRAWIO_DEFAULT_HEIGHT_PX = 520;

/**
 * Delays after the editor's `init` at which focus is handed back to whatever held it when the
 * canvas started, if the editor has taken it meanwhile (it focuses itself some time after load).
 */
export const DRAWIO_FOCUS_RESTORE_DELAYS_MS = [150, 500, 1200];
