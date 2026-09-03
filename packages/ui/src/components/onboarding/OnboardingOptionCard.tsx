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
 * Selected state swaps the card to a gold-tinted background and border and fills the radio.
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
        selected ? 'border-gold/40 bg-gold/15' : 'border-[#f3f4f6] bg-white hover:border-[#e5e7eb]'
      }`}
    >
      {leading}

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[#101828]">{title}</p>
          {tag ? (
            <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#7a5a12] uppercase">
              {tag}
            </span>
          ) : null}
        </div>
        {subtitleLines.map((line, index) => (
          <p key={index} className={`text-xs ${index === 0 ? 'text-[#6a7282]' : 'text-[#99a1af]'}`}>
            {line}
          </p>
        ))}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {trailingStatus ? (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              trailingStatus.tone === 'success'
                ? 'bg-[#dcfce7] text-[#15803d]'
                : 'bg-[#f3f4f6] text-[#6a7282]'
            }`}
          >
            {trailingStatus.label}
          </span>
        ) : null}
        <span
          className={`flex size-5 items-center justify-center rounded-full border transition-colors duration-150 ${
            selected ? 'border-gold bg-gold text-white' : 'border-[#d1d5dc] bg-white'
          }`}
        >
          {selected ? <CheckIcon className="size-2.5" /> : null}
        </span>
      </div>
    </button>
  );
}
