import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  CodeExecutionResult,
  ExplanationResult,
  MockExamRunResult,
  StudentDashboardOverview,
  StudentProfileOverview,
} from '@topsprep/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
import { StartPracticeSessionDto } from './dto/start-practice-session.dto.js';
import { ExplainItemDto } from './dto/explain-item.dto.js';
import { RunCodeDto } from './dto/run-code.dto.js';
import { UpdateExamGoalDto } from './dto/update-exam-goal.dto.js';
import { StudentService } from './student.service.js';

@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get('status')
  getStatus(): ReturnType<StudentService['getModuleStatus']> {
    return this.studentService.getModuleStatus();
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
    return this.studentService.startPracticeSession(user.id, dto.mode, dto.topicId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/sessions/:id/complete')
  @HttpCode(HttpStatus.NO_CONTENT)
  completePracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    return this.studentService.completePracticeSession(user.id, sessionId);
  }

  // Demo/stepping-stone for the Execution Service (Judge0). Runs arbitrary source against
  // client-supplied test cases and returns pass/fail per case. The real coding-item submission
  // flow will take an item id and load its hidden test cases from the Content Bank instead of
  // trusting the client — see docs/instructions/CODE-EXECUTION-JUDGE0.md.
  //
  // `dto.context === 'mock-exam'` returns a verdict-free `MockExamRunResult` instead (design
  // rule #5) — the redaction happens in `StudentService`, before the response is serialised.
  @UseGuards(JwtAuthGuard, RolesGuard)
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
  // Bank by itemId. Never blocks/throws on an AI failure — see AiGatewayService.explainItem.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/explain-item')
  @HttpCode(HttpStatus.OK)
  explainItem(@Body() dto: ExplainItemDto): Promise<ExplanationResult> {
    return this.studentService.explainItem(dto);
  }
}
