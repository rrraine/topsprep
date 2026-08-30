/**
 * Empty dashboard shell — the landing point for both the "Skip for Now" onboarding branch and
 * the post-roadmap "Start Studying" CTA. This is intentionally a placeholder: the real dashboard
 * (Knowledge Map, Study Roadmap widget, review-mode entry points, etc. per SRS Module 4) is a
 * separate build. Ticket scope here is only to have a real route to land on instead of a 404.
 */
export default function DashboardPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-2 bg-cream px-6 text-center">
      <p className="font-heading text-xl font-bold text-[#101828]">Dashboard</p>
      <p className="max-w-[360px] text-sm text-[#99a1af]">
        Your dashboard is being set up. Study Roadmap, Knowledge Map, and review modes will appear
        here soon.
      </p>
    </div>
  );
}
