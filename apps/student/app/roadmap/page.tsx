'use client';

import { useRouter } from 'next/navigation';
import { StudyRoadmapScreen } from '../../../../packages/ui/src/components/roadmap/StudyRoadmapScreen';

export default function RoadmapPage(): React.JSX.Element {
  const router = useRouter();

  return <StudyRoadmapScreen onStartStudying={() => router.push('/dashboard')} />;
}
