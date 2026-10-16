'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AdaptivePracticeHost } from '../../practice/_components/AdaptivePracticeHost';
import { AppRouteSkeleton } from '@topsprep/ui';

/**
 * Study Area session — adaptive practice scoped to one syllabus topic, reached from the Study
 * Plan (`?topicId=` comes from the roadmap's priority topic or a topic row). Same templates and
 * server grading as Zen Mode; routing stays inside the topic, matching difficulty to the
 * student's estimate and rotating question types.
 */
function StudyAreaSession(): React.JSX.Element {
  const topicId = useSearchParams().get('topicId');
  return <AdaptivePracticeHost mode="STUDY_AREA" topicId={topicId} exitDestination="/study-plan" />;
}

export default function StudySessionPage(): React.JSX.Element {
  return (
    <Suspense fallback={<AppRouteSkeleton role="student" />}>
      <StudyAreaSession />
    </Suspense>
  );
}
