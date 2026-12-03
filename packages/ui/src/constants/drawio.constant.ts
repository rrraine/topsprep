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
  // These open with draw.io's small `general` library (boxes, text, lines — what a diagram needs
  // when a shape is missing from the custom one) plus their own custom library below. An empty
  // `libs=` is not an option: draw.io treats it as unset and opens every default library.
  USE_CASE: 'general',
  CLASS: 'general',
  SEQUENCE: 'general',
  ACTIVITY: 'general',
  STATE: 'general',
  ERD: 'er',
  FLOWCHART: 'flowchart',
  // Architecture questions (deployment, component, package, object, timing…) need nodes, servers,
  // databases, clouds and arrows that the UML library alone does not have.
  OTHER_DIAGRAM: 'general;uml;network;arrows2',
};

/**
 * Custom library (`clibs`) a kind's editor opens with, as a path on this app's own origin. The
 * editor loads it from there, so the apps serve it (`app/drawio-libs/<name>/route.ts`).
 */
export const DRAWIO_CUSTOM_LIB_PATH_BY_KIND: Partial<Record<PracticalKindValue, string>> = {
  USE_CASE: '/drawio-libs/use-case',
  CLASS: '/drawio-libs/class',
  SEQUENCE: '/drawio-libs/sequence',
  ACTIVITY: '/drawio-libs/activity',
  STATE: '/drawio-libs/state',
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
