export interface PageHeaderProps {
  title: string;
  subtitle: string;
}

/**
 * @description Shared page header for top-level student pages that aren't the dashboard itself
 * (Study Plan, Review, Progress, …): a title + subtitle. `PebbleStudentShell` already renders the
 * one notification bell every in-app page gets (Standards §G's app shell top bar) — this
 * component used to render a second `NotificationBell` of its own, which meant every page using
 * it showed two bells. Fixed by dropping it here instead of threading notification data through
 * for a bell nobody should see twice.
 * @param props - The page's title and subtitle.
 */
export function PageHeader({ title, subtitle }: PageHeaderProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">{title}</h1>
      <p className="mt-2.5 text-[13px] text-pb-muted">{subtitle}</p>
    </div>
  );
}
