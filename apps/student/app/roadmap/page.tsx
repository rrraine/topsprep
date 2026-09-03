'use client';

import { useRouter } from 'next/navigation';
import { StudyRoadmapScreen } from '@topsprep/ui';

export default function RoadmapPage(): React.JSX.Element {
  const router = useRouter();

  return <StudyRoadmapScreen onStartStudying={() => router.push('/dashboard')} />;
}
