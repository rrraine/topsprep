/**
 * "Start Mission" lands here for now. There is no mission-recommendation or review-session logic
 * yet — that's TOPS-AI (adaptive engine) and TOPS-Assessment (Sprint 3) work — so this is
 * intentionally just a coming-soon placeholder rather than a 404 or a dead button.
 */
export default function MissionComingSoonPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-2 bg-cream px-6 text-center">
      <p className="font-heading text-xl font-bold text-[#101828]">Missions are coming soon</p>
      <p className="max-w-[360px] text-sm text-[#99a1af]">
        Personalized mission recommendations need the adaptive review engine, which is still being
        built. Check back after your next study session.
      </p>
    </div>
  );
}
