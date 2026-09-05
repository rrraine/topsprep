/**
 * "Start Zen Mode" and "Start Mock Exam" both land here for now. The in-session quiz/exam
 * screens (TOPS-Review Review-S5 and Review-S9) are separate, not-yet-designed tickets, so this
 * is intentionally just a coming-soon placeholder rather than a 404 or a dead button.
 */
export default function PracticeComingSoonPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-2 bg-cream px-6 text-center">
      <p className="font-heading text-xl font-bold text-[#101828]">This mode is coming soon</p>
      <p className="max-w-[360px] text-sm text-[#99a1af]">
        The Zen Mode and Mock Exam session screens are still being designed and built. Check back
        soon to start practicing.
      </p>
    </div>
  );
}
