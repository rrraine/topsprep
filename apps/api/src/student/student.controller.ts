import { Controller, Get } from '@nestjs/common';
import { StudentService } from './student.service.js';

@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get('status')
  getStatus(): ReturnType<StudentService['getModuleStatus']> {
    return this.studentService.getModuleStatus();
  }
}
