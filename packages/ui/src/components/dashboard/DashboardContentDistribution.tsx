import { useEffect, useState } from 'react';
import type { DashboardTopicDistribution } from '@topsprep/types';

export interface DashboardContentDistributionProps {
  topics: DashboardTopicDistribution[];
}

/**
 * @description "Content Distribution" list: one row per competency-domain topic with its item
 * count and a bar scaled relative to the topic with the highest count. Bars animate from 0 to
 * their target width on mount via a CSS transition. The list scrolls inside a capped height so a
 * long topic list never stretches the card or overflows the page; the cap grows with the
 * viewport.
 * @param props - The topic/count pairs to render, in display order.
 */
export function DashboardContentDistribution({
  topics,
}: DashboardContentDistributionProps): React.JSX.Element {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const maxCount = Math.max(...topics.map((topic) => topic.count), 1);

  return (
    <div className="flex max-h-[270px] flex-col gap-3 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable] sm:max-h-[320px] lg:max-h-[360px]">
      {topics.map((topic) => (
        <div key={topic.id} className="flex shrink-0 flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-pb-muted">{topic.topic}</span>
            <span className="shrink-0 font-semibold text-pb-ink">{topic.count}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-pb-border bg-pb-surface-3">
            <div
              className="h-full rounded-full bg-pb-green-500 transition-[width] duration-700 ease-out"
              style={{ width: mounted ? `${(topic.count / maxCount) * 100}%` : '0%' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
