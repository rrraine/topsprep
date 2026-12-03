import type { PracticalKindValue } from '@topsprep/types';
import {
  DRAWIO_CUSTOM_LIB_BY_KIND,
  DRAWIO_DEFAULT_LIBS,
  DRAWIO_LIBS_BY_KIND,
  DRAWIO_ORIGIN,
} from '../../constants/drawio.constant';
import { drawioLibraryKey } from '../../lib/drawio-libraries';

export { DRAWIO_ORIGIN };

export type DrawioEvent =
  { kind: 'init' } | { kind: 'configure' } | { kind: 'change'; xml: string } | { kind: 'exit' };

/** The slice of a `MessageEvent` we read (a real `MessageEvent` satisfies it). */
export interface DrawioMessageLike {
  origin: string;
  data: unknown;
  source?: unknown;
}

/** Name of the custom shape library a kind opens with (`lib/drawio-libraries.ts`), if any. */
export function customLibraryFor(kind?: PracticalKindValue): string | undefined {
  return kind ? DRAWIO_CUSTOM_LIB_BY_KIND[kind] : undefined;
}

/**
 * URL of the embedded editor (JSON protocol, minimal UI, no save/exit buttons). `kind` picks the
 * shape library the sidebar opens with; no kind (or one without its own library) keeps UML. A kind
 * with a custom library (use case, class…) adds `configure=1`: the editor then asks for its
 * configuration (the `configure` event) before it starts, and the host answers with the library.
 */
export function buildDrawioEmbedUrl(kind?: PracticalKindValue): string {
  const custom = customLibraryFor(kind);
  // The custom library's key must be in `libs` too, or draw.io leaves its section out.
  const libs = custom
    ? drawioLibraryKey(custom)
    : ((kind && DRAWIO_LIBS_BY_KIND[kind]) ?? DRAWIO_DEFAULT_LIBS);
  const configure = custom ? '&configure=1' : '';
  return `${DRAWIO_ORIGIN}/?embed=1&proto=json&spin=1&libs=${libs}${configure}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;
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
  if (name === 'configure') return { kind: 'configure' };
  if (name === 'exit') return { kind: 'exit' };
  if ((name === 'autosave' || name === 'save') && typeof xml === 'string') {
    return { kind: 'change', xml };
  }
  return null;
}
