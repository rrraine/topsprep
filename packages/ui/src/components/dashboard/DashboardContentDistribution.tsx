'use client';

import { useEffect, useState } from 'react';
import type { DashboardTopicDistribution } from '@topsprep/types';

export interface DashboardContentDistributionProps {
  topics: DashboardTopicDistribution[];
}

/**
 * @description "Content Distribution" list: one row per competency-domain topic with its item
 * count and a bar scaled relative to the topic with the highest count. Bars animate from 0 to
 * their target width on mount via a CSS transition.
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
    <div className="flex flex-col gap-3">
      {topics.map((topic) => (
        <div key={topic.topic} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-[#4a5565]">{topic.topic}</span>
            <span className="shrink-0 font-semibold text-[#364153]">{topic.count}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f3f4f6]">
            <div
              className="h-1.5 rounded-full bg-[#f5b731] transition-[width] duration-700 ease-out"
              style={{ width: mounted ? `${(topic.count / maxCount) * 100}%` : '0%' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
