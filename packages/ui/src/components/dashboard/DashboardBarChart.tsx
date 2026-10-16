'use client';

import type { DashboardChartPoint } from '@topsprep/types';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardChartTooltip } from './DashboardChartTooltip';

export interface DashboardBarChartProps {
  points: DashboardChartPoint[];
}

/**
 * @description Animated bar chart for "Weekly Sessions" — bars grow in on mount (Recharts'
 * default mount animation) and show a popover with the exact value when a bar is hovered or
 * focused.
 * @param props - The chart's `{ label, value }` points, one per weekday.
 */
export function DashboardBarChart({ points }: DashboardBarChartProps): React.JSX.Element {
  return (
    <ResponsiveContainer width="100%" height={176}>
      <BarChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#f3f4f6" />
        <XAxis
          dataKey="label"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#9ca3af', fontSize: 11 }}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 11 }} />
        <Tooltip
          content={<DashboardChartTooltip valueSuffix=" sessions" />}
          cursor={{ fill: '#6366f1', fillOpacity: 0.08 }}
        />
        <Bar
          dataKey="value"
          fill="#6366f1"
          radius={[4, 4, 0, 0]}
          animationDuration={700}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
