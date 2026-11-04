export interface DashboardChartTooltipProps {
  active?: boolean;
  label?: string;
  /** Recharts passes the hovered series' numeric value(s) here. */
  payload?: Array<{ value: number }>;
  valueSuffix?: string;
}

/**
 * @description Popover shown on hover/focus over a point in the User Growth or Weekly Sessions
 * chart — the axis label (e.g. a month or weekday) and the exact value for that point, since the
 * chart itself only shows a handful of gridline labels.
 * @param props - Recharts' hover state (`active`, `label`, `payload`) plus an optional unit
 * suffix for the value.
 */
export function DashboardChartTooltip({
  active,
  label,
  payload,
  valueSuffix = '',
}: DashboardChartTooltipProps): React.JSX.Element | null {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-pb-border bg-pb-surface px-3 py-2 shadow-pb-pop">
      <p className="text-[11px] text-pb-muted">{label}</p>
      <p className="text-sm font-bold text-pb-ink">
        {payload[0]?.value.toLocaleString()}
        {valueSuffix}
      </p>
    </div>
  );
}
