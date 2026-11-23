import type { PracticalKindValue } from '@topsprep/types';
import {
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
 * shape library the sidebar opens with; no kind (or one without its own library) keeps UML.
 */
export function buildDrawioEmbedUrl(kind?: PracticalKindValue): string {
  const libs = (kind && DRAWIO_LIBS_BY_KIND[kind]) ?? DRAWIO_DEFAULT_LIBS;
  return `${DRAWIO_ORIGIN}/?embed=1&proto=json&spin=1&libs=${libs}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;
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
