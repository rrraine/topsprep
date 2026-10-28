import type { DashboardChartPoint } from '@topsprep/types';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardChartTooltip } from './DashboardChartTooltip';

export interface DashboardLineChartProps {
  points: DashboardChartPoint[];
}

/**
 * @description Animated area/line chart for "User Growth" — draws in on mount (Recharts' default
 * mount animation) and shows a popover with the exact value when a point is hovered or focused.
 * @param props - The chart's `{ label, value }` points, one per month.
 */
export function DashboardLineChart({ points }: DashboardLineChartProps): React.JSX.Element {
  return (
    <ResponsiveContainer width="100%" height={176}>
      <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="dashboard-user-growth-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pb-green-500)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--pb-green-500)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--pb-divider)" />
        <XAxis
          dataKey="label"
          axisLine={false}
          tickLine={false}
          tick={{ fill: 'var(--pb-muted)', fontSize: 11 }}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--pb-muted)', fontSize: 11 }} />
        <Tooltip
          content={<DashboardChartTooltip valueSuffix=" users" />}
          cursor={{ stroke: 'var(--pb-ink)', strokeWidth: 1, strokeDasharray: '4 4' }}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="var(--pb-ink)"
          strokeWidth={2}
          fill="url(#dashboard-user-growth-fill)"
          activeDot={{ r: 5, fill: 'var(--pb-ink)', stroke: 'var(--pb-surface)', strokeWidth: 2 }}
          animationDuration={900}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
