import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import type { CodeExecutionResult, StudentDashboardOverview } from '@topsprep/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/index.js';
import { RunCodeDto } from './dto/run-code.dto.js';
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
  getDashboardOverview(): Promise<StudentDashboardOverview> {
    return this.studentService.getDashboardOverview();
  }

  // Demo/stepping-stone for the Execution Service (Judge0). Runs arbitrary source against
  // client-supplied test cases and returns pass/fail per case. The real coding-item submission
  // flow will take an item id and load its hidden test cases from the Content Bank instead of
  // trusting the client — see docs/instructions/CODE-EXECUTION-JUDGE0.md.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('practice/run-code')
  @HttpCode(HttpStatus.OK)
  runCode(@Body() dto: RunCodeDto): Promise<CodeExecutionResult> {
    return this.studentService.runCode(dto);
  }
}
