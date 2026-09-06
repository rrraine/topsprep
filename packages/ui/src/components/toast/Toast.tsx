import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { XIcon } from '../icons/XIcon';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastData {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
}

export interface ToastProps extends ToastData {
  onDismiss: (id: string) => void;
}

/** Per Figma 481-132: bg tint, accent-bar/icon color, icon, and default title per variant. */
const VARIANT_STYLES: Record<
  ToastVariant,
  {
    background: string;
    accentText: string;
    accentBg: string;
    icon: React.ComponentType<{ className?: string }>;
    defaultTitle: string;
  }
> = {
  success: {
    background: 'bg-[#e9f3e8]',
    accentText: 'text-[#387a23]',
    accentBg: 'bg-[#387a23]',
    icon: CheckCircleIcon,
    defaultTitle: 'Success',
  },
  error: {
    background: 'bg-[#f8e9e9]',
    accentText: 'text-[#ff0404]',
    accentBg: 'bg-[#ff0404]',
    icon: XCircleIcon,
    defaultTitle: 'Error',
  },
  warning: {
    background: 'bg-[#fcf9e9]',
    accentText: 'text-[#f5b731]',
    accentBg: 'bg-[#f5b731]',
    icon: WarningIcon,
    defaultTitle: 'Warning',
  },
  info: {
    background: 'bg-[#ecf0fc]',
    accentText: 'text-[#3664dd]',
    accentBg: 'bg-[#3664dd]',
    icon: InfoIcon,
    defaultTitle: 'Info',
  },
};

/**
 * @description A single toast card per the shared Toast component in Figma (node 481:132):
 * tinted background, variant icon + colored accent bar, title/message, and a manual close button.
 * Success toasts auto-dismiss after 10s (per the frame's own copy); error/warning/info toasts stay
 * until the user dismisses them, so this component never hides its own close button.
 */
export function Toast({ variant, title, message, onDismiss, id }: ToastProps): React.JSX.Element {
  const { background, accentText, accentBg, icon: Icon, defaultTitle } = VARIANT_STYLES[variant];
  const isAssertive = variant === 'error' || variant === 'warning';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={`relative flex w-full max-w-sm flex-col overflow-hidden rounded-xl shadow-[0px_4px_4px_0px_rgba(0,0,0,0.25)] sm:max-w-md ${background}`}
    >
      <div className="flex items-start gap-3 p-4">
        <Icon className={`size-6 shrink-0 ${accentText}`} />
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-sm font-semibold text-[#101828]">{title ?? defaultTitle}</p>
          <p className="pt-0.5 text-xs text-[#4a5565]">{message}</p>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(id)}
          className="shrink-0 rounded p-0.5 text-[#4a5565] hover:bg-black/5"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <div className={`h-1 w-full ${accentBg}`} />
    </div>
  );
}
