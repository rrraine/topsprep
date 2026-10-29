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

// Same M1–M4 domain accent tokens StudyPlanCards uses (`MODULE_DOMAIN_VAR`) — kept under the
// legacy pink/green/blue/amber names this card's callers (`focus-area.constant.ts`) already use.
const DOMAIN_VAR: Record<FocusAreaColor, string> = {
  pink: 'var(--pb-domain-sw)',
  green: 'var(--pb-domain-data)',
  blue: 'var(--pb-domain-sec)',
  amber: 'var(--pb-domain-biz)',
};

/**
 * @description Multi-select module card used by the Focus Area step (the "Skip for Now" path):
 * a colored module-code badge (M1–M4), name, and description, with a trailing checkbox-style
 * circle. Unlike `OnboardingOptionCard` (single-select, green-only), several of these can be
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
  const domainColor = DOMAIN_VAR[color];
  return (
    <button
      type="button"
      onClick={onClick}
      style={
        selected
          ? { borderColor: domainColor, backgroundColor: domainColor, opacity: 0.9 }
          : undefined
      }
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors duration-150 ${
        selected ? '' : 'border-pb-border bg-pb-surface hover:border-pb-border-strong'
      }`}
    >
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-pb-ink"
        style={{ backgroundColor: domainColor, opacity: 0.9 }}
      >
        {code}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold text-pb-ink">{name}</p>
        <p className="text-xs text-pb-muted">{description}</p>
      </div>

      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
          selected
            ? 'border-pb-ink bg-pb-ink text-pb-surface'
            : 'border-pb-border-strong bg-pb-surface'
        }`}
      >
        {selected ? <CheckIcon className="size-2.5" /> : null}
      </span>
    </button>
  );
}
