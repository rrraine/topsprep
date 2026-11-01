'use client';

import { useEffect, useId, useState } from 'react';

export interface MermaidDiagramProps {
  /** Mermaid source text, e.g. `classDiagram ...`. */
  source: string;
  /** Accessible name for the drawn diagram, e.g. "Diagram for question 3". */
  label: string;
}

/** Reads a Pebble color token's current value (Mermaid needs real colors, not `var(...)`). */
function readToken(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  return styles.getPropertyValue(name).trim() || fallback;
}

/** Mermaid colors taken from the current theme's tokens, so diagrams match light and dark mode. */
function themeVariables(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement);
  const ink = readToken(styles, '--pb-ink', '#353535');
  const muted = readToken(styles, '--pb-muted', '#696969');
  const surface = readToken(styles, '--pb-surface', '#f9f9f7');
  const surface2 = readToken(styles, '--pb-surface-2', '#f3f3f1');
  return {
    background: surface,
    mainBkg: surface2,
    primaryColor: surface2,
    secondaryColor: surface2,
    tertiaryColor: surface,
    primaryTextColor: ink,
    secondaryTextColor: ink,
    tertiaryTextColor: ink,
    textColor: ink,
    classText: ink,
    nodeBorder: ink,
    primaryBorderColor: ink,
    lineColor: muted,
    edgeLabelBackground: surface,
  };
}

/** The current theme, from `<html data-theme>` (set by the student app's theme toggle). */
function currentTheme(): string {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/**
 * @description Draws a Mermaid diagram in the browser. `mermaid` is loaded only when a diagram is
 * shown, initialized with `securityLevel: 'strict'` (its output is sanitized, so injecting the
 * SVG is safe). Colors come from the Pebble theme tokens and the diagram redraws when the theme
 * changes, so text such as class-diagram multiplicities stays readable in dark mode. While
 * loading, a placeholder holds the space; if rendering fails, the source text is shown instead so
 * the question still works. Give it a `key` per question so a new diagram starts fresh.
 */
export function MermaidDiagram({ source, label }: MermaidDiagramProps): React.JSX.Element {
  const renderId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [theme, setTheme] = useState<string | null>(null);

  // Follow theme switches: watch `<html data-theme>` and redraw when it changes.
  useEffect(() => {
    setTheme(currentTheme());
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (theme === null) return;
    let cancelled = false;
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: themeVariables(),
        });
        const rendered = await mermaid.render(renderId, source);
        if (!cancelled) setSvg(rendered.svg);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [renderId, source, theme]);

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
      // `[&_text]:fill-pb-ink` colors any label Mermaid leaves unstyled (e.g. the "1" / "0..*"
      // multiplicities beside class-diagram lines), which SVG would otherwise draw black.
      className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full [&_text]:fill-pb-ink"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
