/**
 * Pebble rebrand component recipes (UI Design Standards §4–6), as Tailwind class strings built on
 * the `pb-*` theme tokens in `styles/theme.css`. Every color is a token, so each recipe works in
 * light and dark mode without per-component overrides. Compose with a size + variant, e.g.
 * `${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.primary}`.
 */

/** Pill-shaped, 1.5px border, `background .2s, border-color .2s`. Disabled dims to 40%. */
export const PB_BUTTON_BASE =
  'pb-hit inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] whitespace-nowrap transition-[background-color,border-color,color] duration-200 disabled:pointer-events-none disabled:opacity-40';

export const PB_BUTTON_SIZE = {
  lg: 'h-12 px-[22px] text-sm font-bold',
  md: 'h-[42px] px-[18px] text-[13px] font-bold',
  sm: 'h-9 px-4 text-xs font-semibold',
  xs: 'h-[34px] px-4 text-xs font-semibold',
} as const;

export const PB_BUTTON_VARIANT = {
  primary:
    'border-pb-ink bg-pb-ink text-pb-surface hover:border-pb-ink-hover hover:bg-pb-ink-hover',
  secondary: 'border-pb-ink bg-pb-surface text-pb-ink hover:bg-pb-surface-3',
  green:
    'border-pb-green-700 bg-pb-green-700 text-pb-surface hover:border-pb-green-800 hover:bg-pb-green-800',
  danger:
    'border-pb-red-600 bg-pb-red-600 text-pb-surface hover:border-pb-red-700 hover:bg-pb-red-700',
  dangerOutline: 'border-pb-red-600 bg-pb-surface text-pb-red-600 hover:bg-pb-red-50',
  ghost: 'border-transparent bg-transparent text-pb-ink hover:bg-pb-surface-3',
  /** Bordered neutral control, e.g. a dropdown trigger or toolbar pill. */
  outline: 'border border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink',
} as const;

/** Round icon-only button. Needs `aria-label` and `title` at the call site. */
export const PB_ICON_BUTTON =
  'pb-hit inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-pb-border bg-pb-surface text-pb-ink transition-[background-color,border-color] duration-200 hover:border-pb-ink disabled:pointer-events-none disabled:opacity-40';

/** 48px pill input. Error state via `aria-invalid="true"`. */
export const PB_INPUT =
  'h-12 w-full min-w-0 rounded-full border border-pb-border bg-pb-surface px-[22px] text-[13px] text-pb-ink outline-none transition-[border-color] duration-200 placeholder:text-pb-faint focus:border-pb-ink aria-[invalid=true]:border-pb-red-600 disabled:bg-pb-surface-3 disabled:text-pb-muted';

/** Compact pill input for toolbars (search boxes) and dense in-card fields. */
export const PB_INPUT_SM =
  'h-9 w-full min-w-0 rounded-full border border-pb-border bg-pb-surface px-4 text-xs text-pb-ink outline-none transition-[border-color] duration-200 placeholder:text-pb-faint focus:border-pb-ink';

/** Multi-line field: same border/focus rules as inputs, 16px radius since it can't be a pill. */
export const PB_TEXTAREA =
  'w-full min-w-0 resize-y rounded-2xl border border-pb-border bg-pb-surface px-4 py-3 text-[13px] leading-relaxed text-pb-ink outline-none transition-[border-color] duration-200 placeholder:text-pb-faint focus:border-pb-ink';

/** Field label: 12px/600, indented 14px so it lines up with the text inside a pill input. */
export const PB_LABEL = 'pl-3.5 text-xs font-semibold text-pb-ink';

/** Inline field error under an input. Pair with `role="alert"` and `aria-invalid` on the input. */
export const PB_FIELD_ERROR = 'pl-3.5 text-xs text-pb-red-600';

/** Content card (dashboard, tables). Cards never get shadows. */
export const PB_CARD = 'rounded-[22px] border border-pb-border bg-pb-surface';

/** Settings section card. */
export const PB_SECTION = 'rounded-[20px] border border-pb-border bg-pb-surface px-[22px] py-5';

/** Floating layer: menus, popovers, dropdown panels. */
export const PB_POPOVER = 'rounded-[20px] border border-pb-border bg-pb-surface shadow-pb-pop';

/** Dialog panel, used with `Modal`'s `panelClassName`. */
export const PB_DIALOG_PANEL =
  'rounded-[24px] border border-pb-border bg-pb-surface shadow-pb-modal';

/** Scrim behind dialogs, used with `Modal`'s `backdropClassName`. */
export const PB_MODAL_BACKDROP = 'bg-[rgba(var(--pb-shade),0.32)]';

/** 44px menu row inside a popover. */
export const PB_MENU_ROW =
  'flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3';

/** Chip base: pill, 4px 10px, 11px/600. Add a status color from `PB_CHIP_TONE`. */
export const PB_CHIP =
  'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap';

/** Status chip colors (Standards §2.3): state is always paired with a text label. */
export const PB_CHIP_TONE = {
  neutral: 'bg-pb-surface-3 text-pb-muted',
  weak: 'bg-pb-red-50 text-pb-red-700',
  building: 'bg-pb-green-50 text-pb-green-700',
  strong: 'bg-pb-green-100 text-pb-green-700',
  ink: 'bg-pb-ink text-pb-surface',
} as const;

/** 14px busy spinner, `2px solid currentColor`. Pair with `aria-busy` on the button. */
export const PB_SPINNER =
  'inline-block size-3.5 shrink-0 animate-[pbspin_0.7s_linear_infinite] rounded-full border-2 border-current border-r-transparent';

/** Empty state block that replaces a card's content. */
export const PB_EMPTY_STATE =
  'flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-pb-border-strong bg-pb-surface-2 px-4 py-7 text-center';

/** Table header row background and text. */
export const PB_TABLE_HEAD = 'bg-pb-surface-3 text-xs font-semibold text-pb-muted';
