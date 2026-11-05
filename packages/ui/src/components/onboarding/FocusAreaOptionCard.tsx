import { CheckIcon } from '../icons/CheckIcon';

export interface FocusAreaOptionCardProps {
  selected: boolean;
  onClick: () => void;
  code: string;
  name: string;
  /** Comma-separated keyword list, e.g. "Programming, Algorithms, Software engineering,
   * Testing" — rendered as individual tag chips (`screenshots/06-onboarding-4-focus-areas.jpg`). */
  description: string;
}

/**
 * @description Multi-select module card used by the Focus Area step (the "Skip for Now" path): a
 * plain bordered module-code badge (M1–M4), name, a row of tag chips, and a trailing checkbox.
 * Every module gets the same uniform green-selected treatment as `OnboardingOptionCard` — there's
 * no per-module color system in the design, despite the component's name once implying one.
 * @param props - Module content and selection state/handler.
 */
export function FocusAreaOptionCard({
  selected,
  onClick,
  code,
  name,
  description,
}: FocusAreaOptionCardProps): React.JSX.Element {
  const tags = description
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors duration-150 ${
        selected
          ? 'border-pb-ink bg-pb-green-50'
          : 'border-pb-border bg-pb-surface hover:border-pb-border-strong'
      }`}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-pb-border bg-pb-surface text-[15px] font-bold text-pb-ink">
        {code}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-sm font-semibold text-pb-ink">{name}</p>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-pb-border bg-pb-surface px-2 py-0.5 text-[11px] text-pb-muted"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${
          selected
            ? 'border-pb-ink bg-pb-green-500 text-pb-surface'
            : 'border-pb-border-strong bg-pb-surface'
        }`}
      >
        {selected ? <CheckIcon className="size-2.5" /> : null}
      </span>
    </button>
  );
}
