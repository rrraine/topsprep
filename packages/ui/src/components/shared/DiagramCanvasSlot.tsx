'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExpandIcon } from '../icons/ExpandIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { XIcon } from '../icons/XIcon';

/** Public diagrams.net embed. Swap for a self-hosted instance later by passing `embedUrl` —
 *  nothing else about the integration changes (same `proto=json` postMessage protocol). */
const DEFAULT_EMBED_URL = 'https://embed.diagrams.net';

/** Query string for the embed: JSON protocol, minimal chrome, autosave-driven, no Save/Exit
 *  buttons (the host owns persistence and the expand/collapse control). */
const EMBED_QUERY =
  '?embed=1&proto=json&spin=1&libraries=1&noSaveBtn=1&noExitBtn=1&saveAndExit=0&ui=min';

interface DrawioMessage {
  event?: string;
  xml?: string;
}

export interface DiagramCanvasSlotProps {
  /** draw.io XML for the student's current diagram — `null` seeds a blank canvas. */
  readonly xmlValue: string | null;
  /** Fired with the new XML on every draw.io `autosave`/`save` event. */
  readonly onChange: (xml: string) => void;
  /** URL of the reference diagram the student self-assesses against *after* submission — a link
   *  out only, never rendered inline during the attempt (design rule #5). */
  readonly referenceDiagramUrl?: string;
  readonly className?: string;
  /** Base origin of the draw.io embed. Defaults to the public `embed.diagrams.net`; point it at
   *  a self-hosted deployment without touching any other code. */
  readonly embedUrl?: string;
}

/**
 * @description Live draw.io / diagrams.net canvas, embedded as an `<iframe>` and driven over the
 * `proto=json` postMessage protocol (Figma's "DiagramEditor" — Mock Exam's Diagramming panel and
 * Practice/Zen's `<DiagrammingPractice />` both mount this).
 *
 * Flow: the embed posts `{event:'init'}` when ready → we post `{action:'load', xml, autosave:1}`
 * with the current value → the embed posts `{event:'autosave', xml}` on every edit (and
 * `{event:'save'}` on Ctrl+S), which we forward to `onChange`. We load exactly once per embed
 * mount, so our own `onChange` writing back to `xmlValue` never triggers a reload loop.
 *
 * The expand control toggles a full-screen overlay by swapping class names on the wrapper only —
 * the `<iframe>` element itself stays in the same position in the tree across the toggle, so the
 * editor is never reparented and never reloads (which would lose in-progress work).
 *
 * No `sandbox` attribute: draw.io needs scripts, same-origin storage, popups, forms and modal
 * dialogs to function, and the embed runs on its own separate origin already. Set `embedUrl` to
 * a self-hosted instance if that trust boundary matters for a deployment.
 */
export function DiagramCanvasSlot({
  xmlValue,
  onChange,
  referenceDiagramUrl,
  className = '',
  embedUrl = DEFAULT_EMBED_URL,
}: DiagramCanvasSlotProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  // Latest value/handler without making the message listener re-subscribe on every keystroke.
  const xmlRef = useRef<string | null>(xmlValue);
  const onChangeRef = useRef(onChange);
  xmlRef.current = xmlValue;
  onChangeRef.current = onChange;

  const embedOrigin = safeOrigin(embedUrl);

  const post = useCallback(
    (message: Record<string, unknown>): void => {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify(message), embedOrigin);
    },
    [embedOrigin],
  );

  useEffect(() => {
    function handleMessage(event: MessageEvent): void {
      if (event.origin !== embedOrigin || event.source !== iframeRef.current?.contentWindow) {
        return;
      }
      if (typeof event.data !== 'string' || !event.data.startsWith('{')) return;

      let message: DrawioMessage;
      try {
        message = JSON.parse(event.data) as DrawioMessage;
      } catch {
        return;
      }

      switch (message.event) {
        case 'init':
          post({ action: 'load', xml: xmlRef.current ?? '', autosave: 1 });
          setReady(true);
          break;
        case 'autosave':
        case 'save':
          if (typeof message.xml === 'string') onChangeRef.current(message.xml);
          break;
        case 'exit':
          setExpanded(false);
          break;
        default:
          break;
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [embedOrigin, post]);

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 flex flex-col bg-black/40 p-4 backdrop-blur-sm motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]'
          : className
      }
    >
      <div
        className={
          expanded
            ? 'mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface motion-safe:animate-[modal-panel-in_220ms_ease-out_forwards]'
            : 'flex min-h-[480px] w-full flex-1 flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface'
        }
      >
        <div className="flex items-center gap-2 border-b border-pb-border bg-pb-surface-2/70 px-3 py-2">
          <span className="text-[11px] font-semibold text-pb-muted">Diagram editor</span>
          {!ready ? (
            <span className="text-[10px] text-pb-faint">Loading…</span>
          ) : (
            <span className="text-[10px] text-pb-faint">Changes save automatically</span>
          )}
          <div className="flex flex-1 justify-end">
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? 'Exit full-screen' : 'Expand canvas'}
              className="flex items-center justify-center rounded-lg p-1.5 text-pb-muted transition-colors duration-150 hover:bg-pb-surface-3 active:scale-90"
            >
              {expanded ? <XIcon className="size-4" /> : <ExpandIcon className="size-4" />}
            </button>
          </div>
        </div>

        <iframe
          ref={iframeRef}
          src={`${embedUrl}${EMBED_QUERY}`}
          title="Diagram editor"
          className="w-full flex-1 border-0 bg-pb-surface"
          allow="clipboard-read; clipboard-write"
        />

        {referenceDiagramUrl ? (
          <a
            href={referenceDiagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 border-t border-pb-border px-3 py-2 text-[11px] font-medium text-pb-muted transition-colors duration-150 hover:text-pb-ink"
          >
            <ExternalLinkIcon className="size-3" />
            Reference diagram — open to compare after you finish
          </a>
        ) : null}
      </div>
    </div>
  );
}

/** `new URL().origin`, but falls back to `'*'` rather than throwing if a caller passes something
 *  unparseable as `embedUrl` — a bad target just means an unrestricted `postMessage`, not a crash. */
function safeOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '*';
  }
}
