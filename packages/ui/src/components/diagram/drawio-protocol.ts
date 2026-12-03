import type { PracticalKindValue } from '@topsprep/types';
import {
  DRAWIO_CUSTOM_LIB_PATH_BY_KIND,
  DRAWIO_DEFAULT_LIBS,
  DRAWIO_LIBS_BY_KIND,
  DRAWIO_ORIGIN,
} from '../../constants/drawio.constant';

export { DRAWIO_ORIGIN };

export type DrawioEvent = { kind: 'init' } | { kind: 'change'; xml: string } | { kind: 'exit' };

/** The slice of a `MessageEvent` we read (a real `MessageEvent` satisfies it). */
export interface DrawioMessageLike {
  origin: string;
  data: unknown;
  source?: unknown;
}

/**
 * URL of the embedded editor (JSON protocol, minimal UI, no save/exit buttons). `kind` picks the
 * shape library the sidebar opens with; no kind (or one without its own library) keeps UML. A kind
 * with a custom library (use case) also needs `appOrigin`, the origin that serves it.
 */
export function buildDrawioEmbedUrl(kind?: PracticalKindValue, appOrigin?: string): string {
  const customPath = kind && appOrigin ? DRAWIO_CUSTOM_LIB_PATH_BY_KIND[kind] : undefined;
  // A kind whose shapes come from a custom library has no built-in one, so without the origin to
  // load it from the sidebar would be empty: keep UML instead.
  const wantsCustom = kind !== undefined && DRAWIO_CUSTOM_LIB_PATH_BY_KIND[kind] !== undefined;
  const libs =
    wantsCustom && !customPath
      ? DRAWIO_DEFAULT_LIBS
      : ((kind && DRAWIO_LIBS_BY_KIND[kind]) ?? DRAWIO_DEFAULT_LIBS);
  // `U` marks the value as a URL; draw.io fetches it, so it must be absolute and URL-encoded.
  const custom = customPath ? `&clibs=U${encodeURIComponent(`${appOrigin}${customPath}`)}` : '';
  return `${DRAWIO_ORIGIN}/?embed=1&proto=json&spin=1&libs=${libs}${custom}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;
}

/**
 * Turns a `postMessage` from the draw.io iframe into a typed event, or `null` if it must be
 * ignored. Accepts only messages from the draw.io origin and only from `expectedSource` (the
 * iframe's own window) (so another frame on the page cannot impersonate the editor).
 * Never throws; the XML is returned as untrusted text.
 */
export function parseDrawioMessage(
  event: DrawioMessageLike,
  expectedSource: unknown,
): DrawioEvent | null {
  if (event.origin !== DRAWIO_ORIGIN) return null;
  if (event.source !== expectedSource) return null;
  if (typeof event.data !== 'string') return null;
  let body: unknown;
  try {
    body = JSON.parse(event.data);
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null) return null;
  const { event: name, xml } = body as { event?: unknown; xml?: unknown };
  if (name === 'init') return { kind: 'init' };
  if (name === 'exit') return { kind: 'exit' };
  if ((name === 'autosave' || name === 'save') && typeof xml === 'string') {
    return { kind: 'change', xml };
  }
  return null;
}
