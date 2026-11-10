import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  CodeExecutionResult,
  PreAssessmentResult,
  PreAssessmentReview,
  PreAssessmentView,
  ExplanationResult,
  KnowledgeMapOverview,
  LibraryOverview,
  PracticeAreaOverview,
  SessionResult,
  SessionResultItemDetail,
  StudyProfileRadar,
  MockExamAttempt,
  MockExamEligibility,
  MockExamHistoryOverview,
  MockExamResult,
  StartMockExamResult,
  SubmitMockExamResult,
  MockExamRunResult,
  NotificationsOverview,
  NextPracticeItemsResult,
  PracticeResponseResult,
  PracticeSessionSummary,
  StudentDashboardOverview,
  StudentNotificationPreferences,
  StudentPracticeItem,
  StudentProfileOverview,
  StudyPlanOverview,
} from '@topsprep/types';
import { AiCallThrottleGuard } from '../ai-gateway/index.js';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
import { MockExamService } from '../mock-exam/index.js';
import type { SchoolSuggestion } from '../school/index.js';
import {
  FlagMockExamItemDto,
  SaveMockExamAnswerDto,
  StartMockExamDto,
} from './dto/mock-exam.dto.js';
import { StartPracticeSessionDto } from './dto/start-practice-session.dto.js';
import { SubmitPreAssessmentDto } from './dto/submit-pre-assessment.dto.js';
import { CompletePracticeSessionDto } from './dto/complete-practice-session.dto.js';
import { NextPracticeItemsDto } from './dto/next-practice-items.dto.js';
import { RevealPracticeItemDto } from './dto/reveal-practice-item.dto.js';
import { SubmitPracticeResponseDto } from './dto/submit-practice-response.dto.js';
import { SubmitProblemReportDto } from './dto/submit-problem-report.dto.js';
import { ExplainItemDto } from './dto/explain-item.dto.js';
import { RunCodeDto } from './dto/run-code.dto.js';
import { UpdateExamGoalDto } from './dto/update-exam-goal.dto.js';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto.js';
import { UpdateStudyPlanDto } from './dto/update-study-plan.dto.js';
import { RunCodeThrottleGuard } from './guards/run-code-throttle.guard.js';
import { StudentNotificationsService } from './student-notifications.service.js';
import { StudentService } from './student.service.js';

@Controller('student')
export class StudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly mockExamService: MockExamService,
    private readonly studentNotifications: StudentNotificationsService,
  ) {}

  @Get('status')
  getStatus(): ReturnType<StudentService['getModuleStatus']> {
    return this.studentService.getModuleStatus();
  }

  // In-app notifications (header bell). Reading the overview also refreshes them from the
  // student's current data — at most once a minute — so the bell's polling keeps them current.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('notifications/overview')
  getNotificationsOverview(@CurrentUser() user: AuthenticatedUser): Promise<NotificationsOverview> {
    return this.studentNotifications.getOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('notifications/read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllNotificationsRead(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.studentNotifications.markAllRead(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Patch('notifications/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markNotificationRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.studentNotifications.markRead(user.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('notifications/preferences')
  getNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StudentNotificationPreferences> {
    return this.studentNotifications.getPreferences(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Put('notifications/preferences')
  updateNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ): Promise<StudentNotificationPreferences> {
    return this.studentNotifications.updatePreferences(user.id, dto);
  }

  // Account Settings' "Report a problem" (S14) — store-only, no triage workflow (SupportService).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('report-problem')
  @HttpCode(HttpStatus.NO_CONTENT)
  submitProblemReport(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitProblemReportDto,
  ): Promise<void> {
    return this.studentService.submitProblemReport(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('dashboard/overview')
  getDashboardOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudentDashboardOverview> {
    return this.studentService.getDashboardOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('profile/overview')
  getProfileOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudentProfileOverview> {
    return this.studentService.getProfileOverview(user.id);
  }

  // Onboarding step 3 and Account › Profile's school field typeahead. `q` is optional — a blank
  // query returns a starter list of approved schools (alphabetical) rather than erroring, so the
  // frontend can fire this on every keystroke, and on focus, without guarding the empty case itself.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('schools/suggest')
  suggestSchools(@Query('q') q: string | undefined): Promise<SchoolSuggestion[]> {
    return this.studentService.suggestSchools(q ?? '');
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('library')
  getLibraryOverview(@CurrentUser() user: AuthenticatedUser): Promise<LibraryOverview> {
    return this.studentService.getLibraryOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Patch('profile/exam-goal')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateExamGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateExamGoalDto,
  ): Promise<void> {
    return this.studentService.updateExamGoal(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions')
  startPracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartPracticeSessionDto,
  ): Promise<{ id: string; startedAt: Date }> {
    return this.studentService.startPracticeSession(user.id, dto.mode, dto.config);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions/:id/complete')
  @HttpCode(HttpStatus.NO_CONTENT)
  completePracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: CompletePracticeSessionDto,
  ): Promise<void> {
    return this.studentService.completePracticeSession(user.id, sessionId, dto.viewedItemIds ?? []);
  }

  // The pre-assessment (Diagnostic Placement Assessment, SRS UC-2.1): the saved result if taken,
  // else this student's shuffled questions from the content bank's question file.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('pre-assessment')
  getPreAssessment(@CurrentUser() user: AuthenticatedUser): Promise<PreAssessmentView> {
    return this.studentService.getPreAssessment(user.id);
  }

  // The taken pre-assessment's score and every question with the student's answer, the key and
  // the explanation (the roadmap's "Review pre-assessment"). 404 until it's taken.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('pre-assessment/review')
  getPreAssessmentReview(@CurrentUser() user: AuthenticatedUser): Promise<PreAssessmentReview> {
    return this.studentService.getPreAssessmentReview(user.id);
  }

  // Grades and stores the pre-assessment once, seeding the Knowledge Map and Study Plan.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('pre-assessment')
  @HttpCode(HttpStatus.OK)
  submitPreAssessment(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitPreAssessmentDto,
  ): Promise<PreAssessmentResult> {
    return this.studentService.submitPreAssessment(user.id, dto);
  }

  // The AI-Guided Study Roadmap (SRS UC-4.1) — the shape `apps/student/lib/study-plan-api.ts`
  // already expects. Ranking is deterministic and DB-only, so this stays inside the ≤500ms p95
  // target; the AI reason line is served from cache and generated in the background.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('study-plan/overview')
  getStudyPlanOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudyPlanOverview> {
    return this.studentService.getStudyPlanOverview(user.id);
  }

  // "My plan" card's Save (Standards: My plan, v4.1).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Patch('profile/study-plan')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateStudyPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateStudyPlanDto,
  ): Promise<void> {
    return this.studentService.updateStudyPlan(user.id, dto);
  }

  // Session header + resume state (title, "Session N", already-answered items).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('practice/sessions/:id')
  getPracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<PracticeSessionSummary> {
    return this.studentService.getPracticeSession(user.id, sessionId);
  }

  // Results page (Study Area/Zen/Targeted only — Mock Exam has its own result route).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('practice/sessions/:id/results')
  getSessionResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<SessionResult> {
    return this.studentService.getSessionResults(user.id, sessionId);
  }

  // The Results page's read-only question view (Standards §6.18) — one question, in the live
  // session's own shape, so the client re-reveals it with the same functions a live session uses.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('practice/sessions/:id/results/:index')
  getSessionResultItemDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<SessionResultItemDetail> {
    return this.studentService.getSessionResultItemDetail(user.id, sessionId, index);
  }

  // Adaptive item routing (progress-sync/): the next items for a Study Area/Zen session,
  // answer keys stripped. POST rather than GET only because the served-id exclusion list can be
  // long; it doesn't change server state.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions/:id/next-items')
  @HttpCode(HttpStatus.OK)
  getNextPracticeItems(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: NextPracticeItemsDto,
  ): Promise<NextPracticeItemsResult> {
    return this.studentService.getNextPracticeItems(
      user.id,
      sessionId,
      dto.count,
      dto.servedItemIds ?? [],
    );
  }

  // Reveal-as-miss: peeking at an answer before answering records a miss, then reveals it.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions/:id/reveal')
  @HttpCode(HttpStatus.OK)
  revealPracticeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: RevealPracticeItemDto,
  ): Promise<PracticeResponseResult> {
    return this.studentService.revealPracticeItem(user.id, sessionId, dto.itemId);
  }

  // --- Progress views (SRS UC-4.2/4.3) — the student's own history only (design rule #1). ---

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('progress/knowledge-map')
  getKnowledgeMap(@CurrentUser() user: AuthenticatedUser): Promise<KnowledgeMapOverview> {
    return this.studentService.getKnowledgeMap(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('progress/radar')
  getStudyProfileRadar(@CurrentUser() user: AuthenticatedUser): Promise<StudyProfileRadar> {
    return this.studentService.getStudyProfileRadar(user.id);
  }

  // Practice page: recent completed sessions + the Zen "Recommended" tag.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('practice/overview')
  getPracticeAreaOverview(@CurrentUser() user: AuthenticatedUser): Promise<PracticeAreaOverview> {
    return this.studentService.getPracticeAreaOverview(user.id);
  }

  // --- Mock Exam (SRS UC-3.3) — unlimited attempts, official TOPCIT structure. No
  // route here returns correctness before submission (design rule #5). ---

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('mock-exam/eligibility')
  getMockExamEligibility(@CurrentUser() user: AuthenticatedUser): Promise<MockExamEligibility> {
    return this.mockExamService.getEligibility(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('mock-exam/attempts')
  startMockExam(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartMockExamDto,
  ): Promise<StartMockExamResult> {
    return this.mockExamService.startAttempt(user.id, dto.confirmed);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('mock-exam/attempts/:id')
  getMockExamAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<MockExamAttempt> {
    return this.mockExamService.getAttempt(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Put('mock-exam/attempts/:id/answers/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveMockExamAnswer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SaveMockExamAnswerDto,
  ): Promise<void> {
    return this.mockExamService.saveAnswer(user.id, attemptId, itemId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Put('mock-exam/attempts/:id/flags/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  flagMockExamItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: FlagMockExamItemDto,
  ): Promise<void> {
    return this.mockExamService.setFlag(user.id, attemptId, itemId, dto.flagged);
  }

  // Grading can make many AI/Judge0 calls — slow by nature, excluded from the 500ms target.
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('mock-exam/attempts/:id/submit')
  @HttpCode(HttpStatus.OK)
  submitMockExam(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<SubmitMockExamResult> {
    return this.mockExamService.submitAttempt(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('mock-exam/attempts/:id/result')
  getMockExamResult(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<MockExamResult> {
    return this.mockExamService.getResult(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('mock-exam/history')
  getMockExamHistory(@CurrentUser() user: AuthenticatedUser): Promise<MockExamHistoryOverview> {
    return this.studentService.getMockExamHistory(user.id);
  }

  // One published item with every answer key stripped (StudentPracticeItem).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('practice/items/:id')
  getPracticeItem(@Param('id', ParseUUIDPipe) itemId: string): Promise<StudentPracticeItem> {
    return this.studentService.getPracticeItem(itemId);
  }

  // Study Area/Zen answer submission — server-graded (never client-reported correctness), then
  // recorded and folded into the topic's mastery estimate. Per-IP limit here sized for a student
  // answering MCQs back-to-back; the per-account AI budget is charged in StudentService, and only
  // for item types that can actually call the AI (AiCallThrottleGuard can't see the item type).
  @Throttle({ default: { limit: 120, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions/:id/responses')
  @HttpCode(HttpStatus.OK)
  submitPracticeResponse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: SubmitPracticeResponseDto,
  ): Promise<PracticeResponseResult> {
    return this.studentService.submitPracticeResponse(user.id, sessionId, dto.itemId, dto.answer);
  }

  // Demo/stepping-stone for the Execution Service (Judge0). Runs arbitrary source against
  // client-supplied test cases and returns pass/fail per case. The real coding-item submission
  // flow will take an item id and load its hidden test cases from the Content Bank instead of
  // trusting the client — see docs/instructions/CODE-EXECUTION-JUDGE0.md.
  // RunCodeThrottleGuard must run after JwtAuthGuard (it reads request.user.id) — see its doc
  // comment for the per-account cooldown + sustained-window rationale.
  //
  // `dto.context === 'mock-exam'` returns a verdict-free `MockExamRunResult` instead (design
  // rule #5) — the redaction happens in `StudentService`, before the response is serialised.
  @UseGuards(JwtAuthGuard, RolesGuard, RunCodeThrottleGuard)
  @Roles('STUDENT')
  @Post('practice/run-code')
  @HttpCode(HttpStatus.OK)
  runCode(@Body() dto: RunCodeDto): Promise<CodeExecutionResult | MockExamRunResult> {
    const { context, ...request } = dto;
    return context === 'mock-exam'
      ? this.studentService.runCode(request, 'mock-exam')
      : this.studentService.runCode(request);
  }

  // Demo/stepping-stone for the AI Gateway (SP1-86) — same caveat as runCode: the item's
  // question/correct-answer text is client-supplied for now rather than loaded from the Content
  // Bank by itemId (blocked on Content Bank having real seeded items rather than frontend-only
  // placeholders — see docs/API-ENDPOINTS.md). Never blocks/throws on an AI failure — see
  // AiGatewayService.explainItem.
  //
  // Tighter per-IP throttle than the app-wide default, plus the per-account dimension
  // (AiCallThrottleGuard) — each call is a real, billed Gemini request, not just an auth check
  // away from abuse (same two-dimension rationale as /auth/register and /auth/login).
  @Throttle({ default: { limit: 30, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard, AiCallThrottleGuard)
  @Roles('STUDENT')
  @Post('practice/explain-item')
  @HttpCode(HttpStatus.OK)
  explainItem(@Body() dto: ExplainItemDto): Promise<ExplanationResult> {
    return this.studentService.explainItem(dto);
  }
}
