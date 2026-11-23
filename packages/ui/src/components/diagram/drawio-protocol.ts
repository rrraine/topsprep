import { DRAWIO_ORIGIN } from '../../constants/drawio.constant';

export { DRAWIO_ORIGIN };

export type DrawioEvent = { kind: 'init' } | { kind: 'change'; xml: string } | { kind: 'exit' };

/** The slice of a `MessageEvent` we read (a real `MessageEvent` satisfies it). */
export interface DrawioMessageLike {
  origin: string;
  data: unknown;
  source?: unknown;
}

/** URL of the embedded editor (JSON protocol, minimal UI, no save/exit buttons). */
export function buildDrawioEmbedUrl(): string {
  return `${DRAWIO_ORIGIN}/?embed=1&proto=json&spin=1&libs=uml&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;
}

/**
 * Turns a `postMessage` from the draw.io iframe into a typed event, or `null` if it must be
 * ignored. Accepts only messages from the draw.io origin, and, when `expectedSource` is given,
 * only from that exact window (so another frame on the page cannot impersonate the editor).
 * Never throws; the XML is returned as untrusted text.
 */
export function parseDrawioMessage(
  event: DrawioMessageLike,
  expectedSource?: unknown,
): DrawioEvent | null {
  if (event.origin !== DRAWIO_ORIGIN) return null;
  if (expectedSource !== undefined && event.source !== expectedSource) return null;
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
