'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DRAWIO_CHANGE_DEBOUNCE_MS,
  DRAWIO_DEFAULT_HEIGHT_PX,
  DRAWIO_INIT_TIMEOUT_MS,
  DRAWIO_ORIGIN,
} from '../../constants/drawio.constant';
import { createDebouncedEmitter } from './debounced-emitter';
import { buildDrawioEmbedUrl, parseDrawioMessage } from './drawio-protocol';

export interface DrawioCanvasProps {
  /** draw.io XML to load. Only read when the editor starts (and on Retry), not on every change. */
  value: string;
  /** Called (debounced) with the latest XML after the user edits. Never called when `readOnly`. */
  onChange: (xml: string) => void;
  readOnly?: boolean;
  height?: number;
}

type Status = 'loading' | 'ready' | 'error';

/**
 * Embedded diagrams.net editor. Talks to it over `postMessage` (JSON protocol):
 * `init` -> we reply `load` (with `autosave: 1`) -> `autosave`/`save` events carry the XML.
 *
 * Read-only choice: per https://www.drawio.com/doc/faq/embed-mode the `load` message accepts
 * `readOnly: true`, which blocks selecting/editing/moving cells and disables undo/redo (so no
 * autosave is ever sent), while pan/zoom still work. The docs do not document `lightbox` or
 * `chrome=0` for embed mode, so we use `readOnly`. As defence in depth, `onChange` is also
 * suppressed in code when `readOnly` is set.
 *
 * iframe sandbox: `allow-scripts` + `allow-same-origin` are required for the editor to run and
 * use its own storage (it stays isolated from us because it is a different origin);
 * `allow-forms` for its dialogs; `allow-popups` so links inside diagrams can open (popups inherit
 * the sandbox). No top-navigation, no downloads (the minimal UI has no export), no modals.
 */
export function DrawioCanvas({
  value,
  onChange,
  readOnly = false,
  height = DRAWIO_DEFAULT_HEIGHT_PX,
}: DrawioCanvasProps): React.JSX.Element {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  // Keep the latest props in refs so the message listener does not need re-subscribing.
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const readOnlyRef = useRef(readOnly);
  valueRef.current = value;
  onChangeRef.current = onChange;
  readOnlyRef.current = readOnly;

  useEffect(() => {
    const emitter = createDebouncedEmitter(DRAWIO_CHANGE_DEBOUNCE_MS, (xml) =>
      onChangeRef.current(xml),
    );
    const failTimer = setTimeout(() => setStatus('error'), DRAWIO_INIT_TIMEOUT_MS);

    function handle(event: MessageEvent): void {
      const frameWindow = frameRef.current?.contentWindow;
      if (!frameWindow) return;
      const parsed = parseDrawioMessage(event, frameWindow);
      if (!parsed) return;
      if (parsed.kind === 'init') {
        clearTimeout(failTimer);
        frameWindow.postMessage(
          JSON.stringify({
            action: 'load',
            xml: valueRef.current,
            autosave: 1,
            readOnly: readOnlyRef.current,
          }),
          DRAWIO_ORIGIN,
        );
        setStatus('ready');
      } else if (parsed.kind === 'change' && !readOnlyRef.current) {
        emitter.push(parsed.xml);
      }
    }

    window.addEventListener('message', handle);
    return () => {
      window.removeEventListener('message', handle);
      // Unmounting (e.g. Next/Submit right after drawing) must not lose the last edit: hand the
      // pending XML to the parent once, now. Never for read-only. The listener is already gone,
      // so any later autosave from the iframe is ignored.
      if (readOnlyRef.current) emitter.cancel();
      else emitter.flush();
      clearTimeout(failTimer);
    };
  }, [attempt]);

  const retry = useCallback((): void => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  return (
    <div style={{ position: 'relative', height }}>
      <iframe
        key={attempt}
        ref={frameRef}
        src={buildDrawioEmbedUrl()}
        title={readOnly ? 'Diagram viewer' : 'Diagram editor'}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        referrerPolicy="no-referrer"
        style={{ width: '100%', height: '100%', border: 0 }}
      />
      {status === 'loading' && (
        <div
          role="status"
          style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}
        >
          Loading diagram editor...
        </div>
      )}
      {status === 'error' && (
        <div
          role="alert"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            background: 'var(--pb-surface, #fff)',
          }}
        >
          <div>
            <p>The diagram editor could not be loaded.</p>
            <button type="button" onClick={retry}>
              Retry
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
