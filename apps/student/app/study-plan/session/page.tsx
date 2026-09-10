'use client';

import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  StudySessionNavFooter,
  StudySessionQuestionCard,
  StudySessionRevealPanel,
  StudySessionSidebarPanel,
  StudySessionTopBar,
  type StudySessionQuestion,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { STUDENT_NAV_ROUTES } from '../../constants/dashboard.constant';
import { logout } from '../../../lib/auth-api';
import {
  completePracticeSession,
  completePracticeSessionOnUnload,
  startPracticeSession,
} from '../../../lib/practice-session-api';

/**
 * Fixed placeholder question set — there's no real item bank connected yet, so this is
 * deliberately generic rather than dressed up as real TOPCIT content. Swap this for a fetched
 * question set once Review-S1/TOPS-Assessment exists; the components below don't care where the
 * data comes from.
 */
const PLACEHOLDER_QUESTIONS: StudySessionQuestion[] = Array.from({ length: 5 }, (_, index) => ({
  id: `placeholder-${index + 1}`,
  prompt:
    'Placeholder question prompt — real questions will appear here once the item bank is connected.',
  options: [
    { id: 'A', text: 'Placeholder option A' },
    { id: 'B', text: 'Placeholder option B' },
    { id: 'C', text: 'Placeholder option C' },
    { id: 'D', text: 'Placeholder option D' },
  ],
}));

/**
 * Where "Exit Session" returns to. The Figma reference highlights "Practice" as the active left
 * nav item throughout this screen (not "Study Plan", despite this page being reached via the
 * Study Plan's "Continue" button) — matched here for visual consistency with the design; flag if
 * the team intended "Study Plan" instead.
 */
const EXIT_DESTINATION = '/practice';
const ACTIVE_ITEM_ID = 'practice';

/**
 * Study Session page ("StudySessionPage", Figma nodes 346:2608 & 346:2818 — the two frames are
 * unanswered/revealed states of one screen, implemented here as local state rather than two
 * routes). Reached via the Study Plan page's "Continue" button once a real priority
 * recommendation exists (see `onContinue` on `StudyPriorityCard`) — not directly nav-accessible.
 *
 * Everything here is local UI state: selecting an option, flagging a question, and
 * revealing/hiding the answer panel don't compute correctness or show a real explanation, since
 * grading and AI-generated feedback aren't wired up until Sprint 3 (TOPS-AI-S4, Review-S4).
 * Session metadata (title, syllabus tag, session position) and the question set itself are fixed
 * placeholders — there's no real session/roadmap data or item bank connected yet.
 */
export default function StudySessionPage(): React.JSX.Element {
  const router = useRouter();
  const sidebarIdentity = deriveSidebarIdentity(getSessionIdentity(), 'Student');

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedByQuestion, setSelectedByQuestion] = useState<Record<string, string>>({});
  const [flaggedIndexes, setFlaggedIndexes] = useState<Set<number>>(new Set());
  const [revealedIndexes, setRevealedIndexes] = useState<Set<number>>(new Set());

  const totalQuestions = PLACEHOLDER_QUESTIONS.length;
  const currentQuestion = PLACEHOLDER_QUESTIONS[currentIndex];
  const answeredIndexes = new Set(
    PLACEHOLDER_QUESTIONS.reduce<number[]>((indexes, question, index) => {
      if (selectedByQuestion[question.id] !== undefined) indexes.push(index);
      return indexes;
    }, []),
  );

  // Tracks the practice session started for this page visit, for the Study Streak feature.
  // Best-effort: a failed start/complete call never blocks navigation, it just means this
  // attempt doesn't count toward the streak (see practice-session-api.ts).
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    startPracticeSession('STUDY_AREA')
      .then((session) => {
        if (!cancelled) sessionIdRef.current = session.id;
      })
      .catch(() => {
        // No item bank/session backend wired up yet in some environments — the placeholder
        // question flow below still works without a recorded session.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Completes the session exactly once, however the student leaves this page. Every exit path
  // below — the explicit "Exit Session" button, any sidebar link, Logout, and the Profile icon —
  // calls this before navigating; a hard tab close/refresh/back is covered separately by the
  // pagehide listener further down, since those never run a React event handler at all.
  const completeCurrentSession = (): void => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    sessionIdRef.current = null;
    completePracticeSession(sessionId).catch(() => {
      // Best-effort — see the comment on the startPracticeSession call above.
    });
  };

  // Covers tab close, hard refresh, and browser back/forward, none of which run the handlers
  // above. Uses a keepalive fetch rather than the normal completePracticeSession, since a plain
  // fetch can be cancelled mid-flight once the page starts unloading.
  useEffect(() => {
    const handlePageHide = (): void => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) return;
      sessionIdRef.current = null;
      completePracticeSessionOnUnload(sessionId);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  const handleNavigate = (id: string): void => {
    const route = STUDENT_NAV_ROUTES[id];
    if (!route) return;
    completeCurrentSession();
    router.push(route);
  };

  const handleExitSession = (): void => {
    completeCurrentSession();
    router.push(EXIT_DESTINATION);
  };

  const handleProfileClick = (): void => {
    completeCurrentSession();
    router.push('/profile');
  };

  const handleLogoutClick = async (): Promise<void> => {
    completeCurrentSession();
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  };

  function toggleFlagCurrent(): void {
    setFlaggedIndexes((previous) => {
      const next = new Set(previous);
      if (next.has(currentIndex)) {
        next.delete(currentIndex);
      } else {
        next.add(currentIndex);
      }
      return next;
    });
  }

  function toggleRevealCurrent(): void {
    setRevealedIndexes((previous) => {
      const next = new Set(previous);
      if (next.has(currentIndex)) {
        next.delete(currentIndex);
      } else {
        next.add(currentIndex);
      }
      return next;
    });
  }

  function selectOption(optionId: string): void {
    setSelectedByQuestion((previous) => ({ ...previous, [currentQuestion.id]: optionId }));
  }

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(totalQuestions - 1, index)));
  }

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileClick}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: '' }}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
          <StudySessionTopBar
            topicTag="—"
            currentIndex={currentIndex}
            totalQuestions={totalQuestions}
            flagged={flaggedIndexes.has(currentIndex)}
            onToggleFlag={toggleFlagCurrent}
          />

          <StudySessionQuestionCard
            question={currentQuestion}
            selectedOptionId={selectedByQuestion[currentQuestion.id] ?? null}
            onSelectOption={selectOption}
          />

          <StudySessionRevealPanel
            revealed={revealedIndexes.has(currentIndex)}
            onToggle={toggleRevealCurrent}
          />

          <StudySessionNavFooter
            currentIndex={currentIndex}
            totalQuestions={totalQuestions}
            onPrevious={() => jumpTo(currentIndex - 1)}
            onNext={() => jumpTo(currentIndex + 1)}
          />
        </div>

        <StudySessionSidebarPanel
          sessionTitle={null}
          syllabusTag={null}
          sessionNumber={null}
          sessionTotal={null}
          totalQuestions={totalQuestions}
          currentIndex={currentIndex}
          answeredIndexes={answeredIndexes}
          flaggedIndexes={flaggedIndexes}
          onJumpTo={jumpTo}
          onExit={handleExitSession}
        />
      </div>
    </div>
  );
}
