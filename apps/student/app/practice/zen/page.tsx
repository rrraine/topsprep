'use client';

import { AdaptivePracticeHost } from '../_components/AdaptivePracticeHost';

/**
 * Zen Mode — endless, adaptively routed practice across the whole syllabus. `progress-sync/`
 * picks each item (two-tier routing: competency domain, then topic and difficulty, rotating the
 * four TOPCIT question types equally) against the student's latest mastery, and every answer is
 * graded server-side. The single-type demo pages under `/practice/zen/*` still run on
 * placeholder data.
 */
export default function ZenModePage(): React.JSX.Element {
  return <AdaptivePracticeHost mode="ZEN" topicId={null} exitDestination="/practice" />;
}
