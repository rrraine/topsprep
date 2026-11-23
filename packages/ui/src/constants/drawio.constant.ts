/** The only origin we accept messages from and post messages to (embed mode is only supported here). */
export const DRAWIO_ORIGIN = 'https://embed.diagrams.net';

/** How long to wait for the editor's `init` event before showing an error with a Retry button. */
export const DRAWIO_INIT_TIMEOUT_MS = 10_000;

/** Wait this long after the last autosave before calling `onChange`. */
export const DRAWIO_CHANGE_DEBOUNCE_MS = 800;

export const DRAWIO_DEFAULT_HEIGHT_PX = 520;
