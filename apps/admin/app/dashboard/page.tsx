'use client';

import { useState } from 'react';
import { AppSidebar, DEFAULT_ADMIN_NAV_GROUPS } from '@topsprep/ui';

/**
 * Dashboard shell — the landing point after an admin session signs in, wrapped in the shared
 * AppSidebar. This is intentionally a placeholder: the real dashboard content (usage analytics,
 * content-bank overview, pending review queue, etc. per SRS Module 5) is a separate build. Only
 * "Dashboard" has anywhere to navigate to yet, so the other nav items are inert for now.
 */
export default function AdminDashboardPage(): React.JSX.Element {
  const [activeItemId, setActiveItemId] = useState('dashboard');

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={activeItemId}
        onNavigate={setActiveItemId}
        user={{ name: 'Prof. Ana Perez', subtitle: 'Administrator', initials: 'AP' }}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-cream px-6 text-center">
        <p className="font-heading text-xl font-bold text-[#101828]">Dashboard</p>
        <p className="max-w-[360px] text-sm text-[#99a1af]">
          Your dashboard is being set up. Usage analytics, content bank overview, and the review
          queue will appear here soon.
        </p>
      </div>
    </div>
  );
}
