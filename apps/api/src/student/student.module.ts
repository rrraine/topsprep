import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/index.js';
import { ContentBankModule } from '../content-bank/index.js';
import { ProgressSyncModule } from '../progress-sync/index.js';
import { RoadmapModule } from '../roadmap/index.js';
import { StudentController } from './student.controller.js';
import { StudentService } from './student.service.js';

@Module({
  imports: [AuthModule, ContentBankModule, ProgressSyncModule, RoadmapModule],
  controllers: [StudentController],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
