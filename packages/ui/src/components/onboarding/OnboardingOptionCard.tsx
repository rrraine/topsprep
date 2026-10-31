import { CheckIcon } from '../icons/CheckIcon';

export interface OnboardingOptionCardProps {
  selected: boolean;
  onClick: () => void;
  /** Left-hand 48px tile — see `OnboardingOptionTile`. */
  leading: React.ReactNode;
  title: string;
  description?: string;
  /** Optional trailing chip before the check, e.g. "Registration Open", "Common goal". */
  chip?: { label: string; tone: 'success' | 'neutral' };
}

const CHIP_TONE_CLASSES: Record<'success' | 'neutral', string> = {
  success: 'bg-pb-green-100 text-pb-green-700',
  neutral: 'bg-pb-surface-3 text-pb-muted',
};

/**
 * @description Selectable onboarding row (prototype `obDates`/`obLevels`): a leading 48px tile,
 * a 14px/700 title over a 12px muted description, an optional trailing chip, and a trailing
 * check indicator. The chosen card is marked by an ink outline and the filled check only — no
 * green fill on the card or its tile.
 * @param props - Content slots plus selection state/handler.
 */
export function OnboardingOptionCard({
  selected,
  onClick,
  leading,
  title,
  description,
  chip,
}: OnboardingOptionCardProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3.5 rounded-2xl border bg-pb-surface py-3 pr-4 pl-3 text-left text-pb-ink transition-colors duration-150 hover:border-pb-ink ${
        selected ? 'border-pb-ink' : 'border-pb-border'
      }`}
    >
      {leading}

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[14px] font-bold">{title}</span>
        {description ? (
          <span className="text-[12px] leading-normal text-pb-muted">{description}</span>
        ) : null}
      </span>

      {chip ? (
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${CHIP_TONE_CLASSES[chip.tone]}`}
        >
          {chip.label}
        </span>
      ) : null}

      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-150 ${
          selected
            ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
            : 'border-pb-border-strong bg-pb-surface'
        }`}
      >
        {selected ? <CheckIcon className="size-2.5" /> : null}
      </span>
    </button>
  );
}

/**
 * @description The 48px leading tile for an `OnboardingOptionCard` (prototype): a small green
 * eyebrow (e.g. "NOV", "LVL", "TBD") over a 17px/700 value (the day, the level, "?").
 */
export function OnboardingOptionTile({
  eyebrow,
  value,
}: {
  eyebrow: string;
  value: string;
}): React.JSX.Element {
  return (
    <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-pb-border bg-pb-surface leading-none">
      <span className="text-[10px] font-semibold text-pb-green-700">{eyebrow}</span>
      <span className="mt-[3px] text-[17px] font-bold">{value}</span>
    </span>
  );
}
