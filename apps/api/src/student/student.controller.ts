import { Controller, Get, UseGuards } from '@nestjs/common';
import type { StudentDashboardOverview } from '@topsprep/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/index.js';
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
}
