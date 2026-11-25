import { PlayIcon } from '../icons/PlayIcon';
import { PbButton } from '../pebble/PbButton';

export interface PracticeModeCardWideProps {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly eyebrow: string;
  readonly description: string;
  /** Short pill labels, e.g. `['Critical thinking', 'Diagram & code']`. */
  readonly chips: string[];
  readonly tone?: 'green' | 'surface';
  readonly onStart?: () => void;
  readonly disabled?: boolean;
  /** Label of the Start button (default "Start"). */
  readonly buttonLabel?: string;
  /** An optional quieter second button beside Start (e.g. "Start over"). */
  readonly secondaryAction?: { label: string; onClick: () => void; disabled?: boolean };
}

const TONE_CLASSES: Record<'green' | 'surface', string> = {
  green: 'border-pb-green-200 bg-pb-green-50',
  surface: 'border-pb-border bg-pb-surface',
};

const CHIP_TONE_CLASSES: Record<'green' | 'surface', string> = {
  green: 'bg-pb-surface text-pb-ink',
  surface: 'bg-pb-surface-3 text-pb-ink',
};

/**
 * @description Full-width horizontal mode card (icon, eyebrow/title/description, chips, and a
 * Start button) for modes that sit on their own row of the Review page, e.g. Practical
 * Playground. Same tones and typography as `PracticeModeCard`; it stacks vertically on phones.
 * Only the Start button is interactive (it is a real button, so it is keyboard reachable).
 * @param props - Card copy, tone, and the Start handler.
 */
export function PracticeModeCardWide({
  icon,
  title,
  eyebrow,
  description,
  chips,
  tone = 'surface',
  onStart,
  disabled = false,
  buttonLabel = 'Start',
  secondaryAction,
}: PracticeModeCardWideProps): React.JSX.Element {
  return (
    <div
      className={`flex min-w-0 flex-col gap-4 rounded-[22px] border p-6 sm:flex-row sm:items-center sm:gap-6 ${TONE_CLASSES[tone]}`}
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-[18px] border border-pb-border-strong bg-pb-surface text-pb-green-700">
        {icon}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="text-[12px] text-pb-muted">{eyebrow}</p>
          <p className="mt-0.5 text-[24px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
            {title}
          </p>
        </div>
        <p className="text-[13px] leading-relaxed text-pb-muted">{description}</p>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${CHIP_TONE_CLASSES[tone]}`}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto">
        <PbButton
          size="lg"
          onClick={onStart}
          disabled={disabled}
          iconLeft={<PlayIcon className="size-4" />}
          className="w-full sm:w-auto"
        >
          {buttonLabel}
        </PbButton>
        {secondaryAction ? (
          <PbButton
            size="lg"
            variant="secondary"
            onClick={secondaryAction.onClick}
            disabled={secondaryAction.disabled}
            className="w-full sm:w-auto"
          >
            {secondaryAction.label}
          </PbButton>
        ) : null}
      </div>
    </div>
  );
}
