'use client';

import { MoonIcon, PB_ICON_BUTTON, SunIcon } from '@topsprep/ui';
import { useTheme } from '../../../lib/theme';

/**
 * @description Round sun/moon button that flips the Pebble theme, used on the auth screens (the
 * signed-in equivalent is the Dark mode switch in Settings). Both write the same saved choice.
 */
export function ThemeToggleButton({ className = '' }: { className?: string }): React.JSX.Element {
  const { isDark, setDark } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      onClick={() => setDark(!isDark)}
      aria-label={label}
      title={label}
      className={`${PB_ICON_BUTTON} size-11 hover:bg-pb-surface-2 ${className}`}
    >
      {isDark ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
    </button>
  );
}
