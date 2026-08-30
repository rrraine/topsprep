'use client';

import { useRouter } from 'next/navigation';
import { PreAssessmentQuiz } from '../../../../packages/ui/src/components/pre-assessment/PreAssessmentQuiz';

export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();

  return <PreAssessmentQuiz onComplete={() => router.push('/roadmap')} />;
}
