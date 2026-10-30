export interface OnboardingOptionCardProps {
  selected: boolean;
  onClick: () => void;
  /** Left-hand badge/number slot — its own selected-state styling is the caller's responsibility. */
  leading: React.ReactNode;
  title: string;
  subtitleLines: string[];
  /** Optional pill shown in the trailing group, left of the radio — e.g. "Registration Open" or
   * "Common goal" (`screenshots/03-onboarding-1-exam-date.jpg`,
   * `04-onboarding-2-target-level.jpg`: both render the same way, next to the radio, not beside
   * the title). */
  trailingStatus?: { label: string; tone: 'success' | 'neutral' };
}

/**
 * @description Selectable card row used across onboarding steps: a leading badge, a title and one
 * or two lines of supporting copy, and a trailing status pill plus radio indicator. Selected
 * state swaps the card to a green-50 background with an **ink** border (not a green one — matches
 * `Pebble v4.dc.html`'s `sel()` helper) and fills the radio with a green-500 dot inside an ink
 * ring — the leading badge itself never changes with selection, only the card and radio do.
 * @param props - Content slots plus selection state/handler.
 */
export function OnboardingOptionCard({
  selected,
  onClick,
  leading,
  title,
  subtitleLines,
  trailingStatus,
}: OnboardingOptionCardProps): React.JSX.Element {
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
      {leading}

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold text-pb-ink">{title}</p>
        {subtitleLines.map((line, index) => (
          <p key={index} className={`text-xs ${index === 0 ? 'text-pb-muted' : 'text-pb-faint'}`}>
            {line}
          </p>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-4">
        {trailingStatus ? (
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
              trailingStatus.tone === 'success'
                ? 'bg-pb-green-100 text-pb-green-700'
                : 'bg-pb-surface-3 text-pb-muted'
            }`}
          >
            {trailingStatus.label}
          </span>
        ) : null}
        <span
          className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-pb-surface transition-colors duration-150 ${
            selected ? 'border-pb-ink' : 'border-pb-border-strong'
          }`}
        >
          {selected ? <span className="size-2.5 rounded-full bg-pb-green-500" /> : null}
        </span>
      </div>
    </button>
  );
}
