import { PB_SECTION } from '@topsprep/ui';
import type { ReactNode } from 'react';

export interface SettingsSectionProps {
  title: string;
  description?: string;
  /** Right-aligned header controls, e.g. Edit or Cancel/Save. */
  actions?: ReactNode;
  children?: ReactNode;
}

/**
 * @description One Pebble settings section: radius 20, padding 20/22, an `h3` title (15px/700)
 * with a muted one-line description, optional header actions, then the section body.
 * @param props - Title, description, header actions, and body.
 */
export function SettingsSection({
  title,
  description,
  actions,
  children,
}: SettingsSectionProps): React.JSX.Element {
  return (
    <section className={`${PB_SECTION} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold">{title}</h3>
          {description ? <p className="mt-1 text-xs text-pb-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
