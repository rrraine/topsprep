'use client';

import { useRouter } from 'next/navigation';
import { PreAssessmentQuiz } from '@topsprep/ui';

export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();

  return <PreAssessmentQuiz onComplete={() => router.push('/roadmap')} />;
}
