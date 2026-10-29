import { CheckIcon } from '../icons/CheckIcon';

export interface OnboardingOptionCardProps {
  selected: boolean;
  onClick: () => void;
  /** Left-hand badge/number slot — its own selected-state styling is the caller's responsibility. */
  leading: React.ReactNode;
  title: string;
  /** Optional small pill next to the title, e.g. "Common goal". */
  tag?: string;
  subtitleLines: string[];
  /** Optional status pill shown above the radio, e.g. "Registration Open". */
  trailingStatus?: { label: string; tone: 'success' | 'neutral' };
}

/**
 * @description Selectable card row used across onboarding steps: a leading badge, a title (with
 * an optional inline tag), one or two lines of supporting copy, and a trailing radio indicator.
 * Selected state swaps the card to a green-tinted background and border and fills the radio.
 * @param props - Content slots plus selection state/handler.
 */
export function OnboardingOptionCard({
  selected,
  onClick,
  leading,
  title,
  tag,
  subtitleLines,
  trailingStatus,
}: OnboardingOptionCardProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors duration-150 ${
        selected
          ? 'border-pb-green-300 bg-pb-green-50'
          : 'border-pb-border bg-pb-surface hover:border-pb-border-strong'
      }`}
    >
      {leading}

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-pb-ink">{title}</p>
          {tag ? (
            <span className="rounded-full bg-pb-green-150 px-2 py-0.5 text-[10px] font-bold tracking-wide text-pb-green-700 uppercase">
              {tag}
            </span>
          ) : null}
        </div>
        {subtitleLines.map((line, index) => (
          <p key={index} className={`text-xs ${index === 0 ? 'text-pb-muted' : 'text-pb-faint'}`}>
            {line}
          </p>
        ))}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {trailingStatus ? (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              trailingStatus.tone === 'success'
                ? 'bg-pb-green-100 text-pb-green-700'
                : 'bg-pb-surface-3 text-pb-muted'
            }`}
          >
            {trailingStatus.label}
          </span>
        ) : null}
        <span
          className={`flex size-5 items-center justify-center rounded-full border transition-colors duration-150 ${
            selected
              ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
              : 'border-pb-border-strong bg-pb-surface'
          }`}
        >
          {selected ? <CheckIcon className="size-2.5" /> : null}
        </span>
      </div>
    </button>
  );
}
