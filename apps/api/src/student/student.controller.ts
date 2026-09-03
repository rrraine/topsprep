import { Controller, Get, UseGuards } from '@nestjs/common';
import type { StudentDashboardOverview } from '@topsprep/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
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
}
