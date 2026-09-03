'use client';

import { useState } from 'react';
import { AppSidebar, DEFAULT_STUDENT_NAV_GROUPS } from '@topsprep/ui';
import { clearSessionCookie } from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';

/**
 * Dashboard shell — the landing point for both the "Skip for Now" onboarding branch and the
 * post-roadmap "Start Studying" CTA, now wrapped in the shared AppSidebar. This is intentionally
 * still a placeholder: the real dashboard content (Knowledge Map, Study Roadmap widget,
 * review-mode entry points, etc. per SRS Module 4) is a separate build. Only "Home" has anywhere
 * to navigate to yet, so the other nav items are inert for now.
 */
export default function DashboardPage(): React.JSX.Element {
  const router = useRouter();
  const [activeItemId, setActiveItemId] = useState('home');

  const handleLogoutClick = (): void => {
    clearSessionCookie();
    router.push('/');
  };

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId={activeItemId}
        onNavigate={setActiveItemId}
        onLogoutClick={handleLogoutClick}
        user={{ name: 'John Dela Cruz', subtitle: 'BSCS 3-A', initials: 'JD' }}
      />
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 bg-cream px-6 pt-14 text-center lg:pt-0">
        <p className="font-heading text-xl font-bold text-[#101828]">Dashboard</p>
        <p className="max-w-[360px] text-sm text-[#99a1af]">
          Your dashboard is being set up. Study Roadmap, Knowledge Map, and review modes will appear
          here soon.
        </p>
      </div>
    </div>
  );
}
