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

export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const { items, isLoading, isEmpty, submit } = useDiagnosticAssessment();

  if (isLoading) return <LoadingState />;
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
