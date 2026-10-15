'use client';

import { useRouter } from 'next/navigation';
import { PreAssessmentQuiz, type PreAssessmentQuestion } from '@topsprep/ui';
import { useDiagnosticAssessment } from '../../lib/hooks/use-diagnostic-assessment';

function LoadingState(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-cream text-sm text-[#99a1af]">
      Preparing your diagnostic assessment…
    </div>
  );
}

function EmptyState({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-cream px-6 text-center text-sm text-[#99a1af]">
      {message}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-cream px-6 text-center">
      <p className="text-sm text-[#99a1af]">
        Something went wrong loading your diagnostic assessment.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full bg-gold px-5 py-2 text-sm font-semibold text-[#101828] hover:bg-gold/90"
      >
        Try again
      </button>
    </div>
  );
}

export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const { items, isLoading, isEmpty, isError, retry, submit } = useDiagnosticAssessment();

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={retry} />;
  if (isEmpty) {
    return (
      <EmptyState message="The diagnostic assessment isn't available yet — check back soon." />
    );
  }

  const questions: PreAssessmentQuestion[] = items.map((item) => ({
    id: item.id,
    category: item.topicName,
    prompt: item.question,
    options:
      item.content.type === 'multiple-choice'
        ? item.content.options.map((option) => ({ id: option.id, label: option.text }))
        : [],
  }));

  return (
    <PreAssessmentQuiz
      questions={questions}
      onComplete={(answers) => submit(answers, { onSuccess: () => router.push('/roadmap') })}
    />
  );
}
