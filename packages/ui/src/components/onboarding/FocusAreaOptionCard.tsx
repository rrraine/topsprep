import { CheckIcon } from '../icons/CheckIcon';

export type FocusAreaColor = 'pink' | 'green' | 'blue' | 'amber';

export interface FocusAreaOptionCardProps {
  selected: boolean;
  onClick: () => void;
  code: string;
  color: FocusAreaColor;
  name: string;
  description: string;
}

const BADGE_COLOR_CLASSES: Record<FocusAreaColor, string> = {
  pink: 'bg-[#fbe4ef] text-[#a3184f]',
  green: 'bg-[#e3f5e6] text-[#1f7a3d]',
  blue: 'bg-[#e3f0fb] text-[#1f5f9e]',
  amber: 'bg-[#f5ead9] text-[#8a5a24]',
};

const SELECTED_CARD_CLASSES: Record<FocusAreaColor, string> = {
  pink: 'border-[#f0a8c9] bg-[#fbe4ef]',
  green: 'border-[#9bdcac] bg-[#e3f5e6]',
  blue: 'border-[#a3c9ed] bg-[#e3f0fb]',
  amber: 'border-[#e8c98a] bg-[#f5ead9]',
};

/**
 * @description Multi-select module card used by the Focus Area step (the "Skip for Now" path):
 * a colored module-code badge (M1–M4), name, and description, with a trailing checkbox-style
 * circle. Unlike `OnboardingOptionCard` (single-select, gold-only), several of these can be
 * selected at once and each card tints to its own module color when selected.
 * @param props - Module content, its color, and selection state/handler.
 */
export function FocusAreaOptionCard({
  selected,
  onClick,
  code,
  color,
  name,
  description,
}: FocusAreaOptionCardProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors duration-150 ${
        selected ? SELECTED_CARD_CLASSES[color] : 'border-[#f3f4f6] bg-white hover:border-[#e5e7eb]'
      }`}
    >
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${BADGE_COLOR_CLASSES[color]}`}
      >
        {code}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold text-[#101828]">{name}</p>
        <p className="text-xs text-[#6a7282]">{description}</p>
      </div>

      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
          selected ? 'border-gold bg-gold text-white' : 'border-[#d1d5dc] bg-white'
        }`}
      >
        {selected ? <CheckIcon className="size-2.5" /> : null}
      </span>
    </button>
  );
}
