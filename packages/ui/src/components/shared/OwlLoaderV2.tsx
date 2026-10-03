export type OwlLoaderState = 'waking' | 'processing' | 'success' | 'error';

export interface OwlLoaderV2Props {
  readonly state: OwlLoaderState;
  /** Pupil / halo accent color for the non-error states. Defaults to `--color-gold`. `error`
   *  always uses its own desaturated neutral (see `ERROR_ACCENT`), never this prop — the spec
   *  calls for the owl to visibly "have a bad moment" via a color swap independent of whatever
   *  accent the caller normally uses. */
  readonly accent?: string;
  /** Brow + eye-outline stroke color. Defaults to `--color-cream`, which only reads correctly
   *  against a dark host (e.g. `FullPageOwlLoader`'s navy background) — light-on-light hosts like
   *  `AiExplanationPanel`'s pale blue panel must override this or the mascot is invisible. */
  readonly lineColor?: string;
  /** Rendered width in px; height follows the mascot's own aspect ratio. */
  readonly size?: number;
  readonly className?: string;
}

const VIEW_BOX = '4 14 56 46';
const ASPECT_RATIO = 46 / 56;

/** Desaturated neutral swapped in for the gold accent (pupils) while `error` — deliberately grey
 *  rather than red so the mascot doesn't duplicate the app's existing `#ef4444` error convention;
 *  the pose itself, not a red owl, is what signals failure. Exported so `OwlActionOverlay` can
 *  match its `ProgressBar` fill to the same muted color when the action it's tracking fails. */
export const ERROR_ACCENT = '#9aa0ac';

interface EyeSpec {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly pupilR: number;
  /** Stagger for the `waking` pop-in — right eye follows left. */
  readonly wakeDelayMs: number;
  /** Half-period negative delay so left/right bounce in `processing` alternate. */
  readonly bounceDelay: string;
  /** Small lag so the `error` blink reads as organic rather than a perfectly synced pair. */
  readonly errorBlinkDelayMs: number;
}

const LEFT_EYE: EyeSpec = {
  cx: 21,
  cy: 38,
  r: 9.5,
  pupilR: 3.5,
  wakeDelayMs: 0,
  bounceDelay: '0s',
  errorBlinkDelayMs: 0,
};
const RIGHT_EYE: EyeSpec = {
  cx: 44,
  cy: 32,
  r: 9.5,
  pupilR: 3.5,
  wakeDelayMs: 150,
  bounceDelay: '-0.55s',
  errorBlinkDelayMs: 80,
};

const LEFT_BROW_D = {
  normal: 'M6 42 C8 27 22 22 31 32',
  droop: 'M6 45 A20 20 0 0 1 31 41',
};
const RIGHT_BROW_D = {
  normal: 'M31 30 A17 20 0 0 1 57 26',
  droop: 'M31 41 A24 24 0 0 1 57 38',
};

const FILL_BOX_CENTER: React.CSSProperties = {
  transformBox: 'fill-box',
  transformOrigin: 'center',
};
/** Head-tilt pivot for `error` — the same point the `success` halo rings out from. */
const TILT_ORIGIN: React.CSSProperties = { transformBox: 'fill-box', transformOrigin: '32px 36px' };

/** Smooths any `d`/`transform` change that happens *without* an active keyframe animation — most
 *  relevantly, leaving `error` for another state reverts the drooped brow `d` and the head tilt
 *  back to their normal values, and this turns that revert into a brief eased morph (the spec's
 *  "brief reverse of the Droop beat" on retry) instead of an instant snap. Has no effect while a
 *  state's own keyframe animation is actively driving the same property — animations always take
 *  priority over transitions on the property they're animating. */
const REVERT_TRANSITION =
  'motion-safe:[transition:d_400ms_ease-in-out,transform_400ms_ease-in-out]';

/**
 * @description The TopsPrep owl mascot used as the app's loading indicator, ported from the
 * OwlLoaderV2 design mockup (`packages/ui/src/Owl Loading Screen v2 (standalone).html`) into
 * plain CSS-keyframe animation (see `theme.css`'s `owl-*` keyframes) — no animation library exists
 * in this monorepo. Renders only the mascot itself: no progress bar, background, or text, so it
 * composes into both `FullPageOwlLoader` (full-page loads) and `OwlActionOverlay` (in-page action
 * loads) alongside a separately-controlled `ProgressBar`. Purely decorative — wrapping components
 * own the accessible status text via an `aria-live` region, since the mascot alone conveys nothing
 * a screen reader user needs.
 *
 * `error`'s entrance (Startle → Droop → Settle/tilt → Idle hold, ~2s) holds on its final pose
 * rather than looping or auto-resolving — every element's *base* (non-animated) style is already
 * that final pose, with the `motion-safe:`-gated keyframe only responsible for the journey there.
 * That means a `prefers-reduced-motion: reduce` visitor sees the settled tilted/drooped/muted pose
 * immediately, per spec, rather than the neutral pose the other three states fall back to.
 * @param props - Which pose to render (`waking`/`processing`/`success`/`error`), plus optional
 * accent color and pixel size.
 */
export function OwlLoaderV2({
  state,
  accent,
  lineColor,
  size = 160,
  className = '',
}: OwlLoaderV2Props): React.JSX.Element {
  const goldAccent = accent ?? 'var(--color-gold)';
  const strokeColor = lineColor ?? 'var(--color-cream)';
  const height = size * ASPECT_RATIO;

  const isWaking = state === 'waking';
  const isProcessing = state === 'processing';
  const isSuccess = state === 'success';
  const isError = state === 'error';

  function browAnimClass(side: 'left' | 'right'): string {
    const classes: string[] = [REVERT_TRANSITION];
    if (isWaking) classes.push('motion-safe:animate-[owl-brow-draw_800ms_ease-out_forwards]');
    if (isProcessing) {
      classes.push('motion-safe:animate-[owl-brow-bounce_1100ms_ease-in-out_infinite]');
    }
    if (isError) {
      classes.push(
        side === 'left'
          ? 'motion-safe:animate-[owl-brow-droop-left_2000ms_ease-out_forwards]'
          : 'motion-safe:animate-[owl-brow-droop-right_2000ms_ease-out_forwards]',
      );
    }
    return classes.join(' ');
  }

  function eyeGroupAnimClass(): string {
    const classes: string[] = [];
    if (isWaking) {
      classes.push(
        'motion-safe:animate-[owl-eye-pop_550ms_cubic-bezier(0.34,1.56,0.64,1)_forwards]',
      );
    }
    if (isProcessing)
      classes.push('motion-safe:animate-[owl-eye-bounce_1100ms_ease-in-out_infinite]');
    // Delay (the per-eye asymmetric blink lag) is applied via inline `animationDelay` in
    // `renderEye`, not baked into this class string — Tailwind's class scanner only picks up
    // complete, literal class strings from the source text, so a template-literal-interpolated
    // class (e.g. one with `${errorDelayMs}` spliced in) would never match any generated CSS.
    if (isError) classes.push('motion-safe:animate-[owl-error-eye_2000ms_ease-in-out_forwards]');
    return classes.join(' ');
  }

  function renderBrow(side: 'left' | 'right'): React.JSX.Element {
    const d = side === 'left' ? LEFT_BROW_D : RIGHT_BROW_D;
    return (
      <path
        key={side}
        d={isError ? d.droop : d.normal}
        fill="none"
        stroke={strokeColor}
        strokeWidth={4}
        strokeLinecap="round"
        pathLength={isWaking ? 1 : undefined}
        strokeDasharray={isWaking ? 1 : undefined}
        className={browAnimClass(side)}
        style={
          isProcessing
            ? { ...FILL_BOX_CENTER, animationDelay: side === 'right' ? '-0.55s' : '0s' }
            : undefined
        }
      />
    );
  }

  function renderEye(eye: EyeSpec): React.JSX.Element {
    const errorDelay = isError ? `${eye.errorBlinkDelayMs}ms` : undefined;
    return (
      <g
        key={eye.cx}
        className={`${REVERT_TRANSITION} ${eyeGroupAnimClass()}`}
        style={{
          ...FILL_BOX_CENTER,
          transform: isError ? 'scaleY(0.55)' : undefined,
          animationDelay: isWaking
            ? `${eye.wakeDelayMs}ms`
            : isProcessing
              ? eye.bounceDelay
              : errorDelay,
        }}
      >
        <circle
          cx={eye.cx}
          cy={eye.cy}
          r={eye.r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={4}
        />
        <circle
          cx={eye.cx}
          cy={eye.cy}
          r={eye.pupilR}
          fill={isError ? ERROR_ACCENT : goldAccent}
          className={
            isSuccess
              ? 'motion-safe:animate-[owl-pupil-settle_650ms_ease-out_forwards]'
              : isError
                ? 'motion-safe:animate-[owl-error-pupil-dilate_2000ms_ease-out_forwards]'
                : ''
          }
          style={isError ? { ...FILL_BOX_CENTER, animationDelay: errorDelay } : FILL_BOX_CENTER}
        />
      </g>
    );
  }

  return (
    <svg
      viewBox={VIEW_BOX}
      width={size}
      height={height}
      aria-hidden="true"
      className={className}
      style={{ display: 'block', overflow: 'visible' }}
    >
      {isSuccess ? (
        <circle
          cx={32}
          cy={36}
          r={29}
          fill="none"
          stroke={goldAccent}
          strokeWidth={1.4}
          vectorEffect="non-scaling-stroke"
          className="opacity-30 motion-safe:animate-[owl-halo-pulse_700ms_ease-out_forwards]"
          style={FILL_BOX_CENTER}
        />
      ) : null}
      {/* Head-tilt wrapper — settles error's signature tilted pose; a no-op for every other
          state. Holds `rotate(-6deg)` as its own base style so reduced-motion visitors land on
          the tilted pose with no animated transition, per spec. */}
      <g
        className={`${REVERT_TRANSITION} ${isError ? 'motion-safe:animate-[owl-error-tilt_2000ms_ease-out_forwards]' : ''}`}
        style={{ ...TILT_ORIGIN, transform: isError ? 'rotate(-6deg)' : undefined }}
      >
        {/* Ambient idle-hold bob, nested so it composes with the tilt above instead of fighting
            it. Only ever animated (never a static offset), so reduced motion — which drops this
            class entirely — renders a genuinely still pose rather than a bob frozen mid-cycle. */}
        <g
          className={
            isError
              ? 'motion-safe:animate-[owl-error-breathe_3000ms_ease-in-out_1800ms_infinite]'
              : ''
          }
        >
          {renderBrow('left')}
          {renderBrow('right')}
          {renderEye(LEFT_EYE)}
          {renderEye(RIGHT_EYE)}
        </g>
      </g>
    </svg>
  );
}
