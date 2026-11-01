'use client';

import { useEffect, useId, useState } from 'react';

export interface MermaidDiagramProps {
  /** Mermaid source text, e.g. `classDiagram ...`. */
  source: string;
  /** Accessible name for the drawn diagram, e.g. "Diagram for question 3". */
  label: string;
}

/**
 * @description Draws a Mermaid diagram in the browser. `mermaid` is loaded only when a diagram is
 * shown, initialized with `securityLevel: 'strict'` (its output is sanitized, so injecting the
 * SVG is safe). While loading, a placeholder holds the space; if rendering fails, the source text
 * is shown instead so the question still works. Give it a `key` per question so a new diagram
 * starts fresh.
 */
export function MermaidDiagram({ source, label }: MermaidDiagramProps): React.JSX.Element {
  const renderId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
        const rendered = await mermaid.render(renderId, source);
        if (!cancelled) setSvg(rendered.svg);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [renderId, source]);

  if (failed) {
    return (
      <pre className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface-2 px-4 py-3 font-mono text-[12px] leading-[1.6] text-pb-ink">
        {source}
      </pre>
    );
  }
  if (!svg) {
    return <div aria-busy="true" className="h-40 animate-pulse rounded-[14px] bg-pb-surface-2" />;
  }
  return (
    <div
      role="img"
      aria-label={label}
      className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
