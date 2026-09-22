import { ERROR_ACCENT, OwlLoaderV2 } from './OwlLoaderV2';
import { ProgressBar } from './ProgressBar';

export type OwlActionOverlayState = 'processing' | 'success' | 'error';

export interface OwlActionOverlayProps {
  readonly state: OwlActionOverlayState;
  /** 0–100 for a determinate bar; omit for the indeterminate default. */
  readonly progress?: number;
  /** `'white-fade'` (default) dims/blurs whatever's behind this with a neutral scrim — the same
   *  scrim regardless of `state`, since the mascot's pose (not the backdrop's color) is what
   *  signals processing/success/error. `'none'` renders just the mascot + bar with no scrim, for
   *  call sites already sitting inside another backdrop (e.g. `Modal`'s own dark one) — a second
   *  full scrim on top of that would double up. */
  readonly backdrop?: 'white-fade' | 'none';
  /** Drives a visually-hidden `aria-live` status region — required because there's no visible
   *  label to fall back on. Pass state-specific copy (e.g. "Submitting exam" vs "Submission
   *  failed") so the change is actually announced when `state` changes. */
  readonly srLabel: string;
  readonly className?: string;
}

const OWL_SIZE = 72;

/**
 * @description In-page/action-loading context for `OwlLoaderV2` — a compact mascot + `ProgressBar`
 * over the calling content, for the larger named action-loading moments (submitting an exam,
 * generating an AI report) rather than routine form-field saves. Positions itself `absolute
 * inset-0`, so the caller's container needs `relative` positioning — that container can be the
 * whole viewport or a single card/panel.
 *
 * On `error`, the bar switches to the same desaturated `ERROR_ACCENT` the mascot's pupils use and
 * freezes mid-animation (via `ProgressBar`'s `frozen`) rather than resetting — "it stalled," not
 * "it started over."
 * @param props - Which pose to show, optional determinate progress, backdrop style, and the
 * required screen-reader status text.
 */
export function OwlActionOverlay({
  state,
  progress,
  backdrop = 'white-fade',
  srLabel,
  className = '',
}: OwlActionOverlayProps): React.JSX.Element {
  const isError = state === 'error';

  return (
    <div
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 ${
        backdrop === 'white-fade'
          ? 'bg-white/85 backdrop-blur-sm motion-safe:animate-[modal-backdrop-in_180ms_ease-out_forwards]'
          : ''
      } ${className}`}
    >
      <div role="status" aria-live="polite" className="sr-only">
        {srLabel}
      </div>
      {/* OwlLoaderV2's default cream/gold pair assumes a dark host. This overlay's own default
          backdrop is a light white-fade (and `backdrop="none"` call sites are, in practice, also
          light — e.g. Modal's white panel) — always use the dark line/accent pair so the mascot
          is actually visible instead of light-on-light. */}
      <OwlLoaderV2
        state={state}
        size={OWL_SIZE}
        lineColor="var(--color-navy-dark)"
        accent={isError ? ERROR_ACCENT : '#b45309'}
      />
      <div className="w-40">
        <ProgressBar
          variant={progress === undefined ? 'indeterminate' : 'determinate'}
          value={progress}
          accent={isError ? ERROR_ACCENT : undefined}
          frozen={isError}
          aria-label={srLabel}
        />
      </div>
    </div>
  );
}
