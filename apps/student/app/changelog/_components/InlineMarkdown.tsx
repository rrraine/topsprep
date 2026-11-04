// `**bold**`, `` `code` `` and `[text](https://…)` — all a changelog line uses.
const INLINE_TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
const LINK_TOKEN = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/;

/**
 * @description Renders the small inline-Markdown subset CHANGELOG.md items use. Anything else
 * stays plain text, and React escapes it.
 */
export function InlineMarkdown({ text }: { text: string }): React.JSX.Element {
  const parts = text.split(INLINE_TOKEN).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-semibold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={i}
              className="rounded border border-pb-border bg-pb-shade-3 px-1 py-px font-mono text-[0.85em]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        const link = LINK_TOKEN.exec(part);
        if (link) {
          return (
            <a
              key={i}
              href={link[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-pb-border-strong underline-offset-2 hover:text-pb-green-700"
            >
              {link[1]}
            </a>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
