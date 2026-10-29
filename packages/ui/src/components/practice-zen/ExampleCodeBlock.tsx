export interface ExampleCodeBlockProps {
  code: string;
  className?: string;
}

/**
 * @description "Example" code block (`screenshots/12-diagnostic-question.jpg`, SCREEN_SPECS.md
 * §S7: "Optional 'Example' blocks ... code (`<pre>`, mono)"): a small green "Example" tag sitting
 * on a bordered card's top edge, holding preformatted monospace code. Circled-letter line markers
 * (Ⓐ Ⓑ Ⓒ Ⓓ) are literal Unicode characters already in `code` — no special parsing here, just a
 * `<pre>` block. Only the code variant of "Example" is modeled so far; the spec's other variants
 * (candidate chips, a table, a diagram) aren't built yet.
 */
export function ExampleCodeBlock({
  code,
  className = '',
}: ExampleCodeBlockProps): React.JSX.Element {
  return (
    <div className={`relative ${className}`}>
      <span className="absolute -top-3 left-4 rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
        Example
      </span>
      <pre className="overflow-x-auto rounded-2xl border border-pb-border bg-pb-surface p-5 pt-6 font-mono text-[13px] leading-relaxed text-pb-ink">
        {code}
      </pre>
    </div>
  );
}
