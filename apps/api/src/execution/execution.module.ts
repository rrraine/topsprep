import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { ExecutionService } from './execution.service.js';

/**
 * @description Wraps the self-hosted Judge0 code runner. Internal-only: no controller — the
 * Student API calls `ExecutionService` on a coding-item submission. Nothing else may talk to
 * Judge0 directly (design rule #6).
 */
@Module({
  imports: [AppConfigModule],
  providers: [ExecutionService],
  exports: [ExecutionService],
})
export class ExecutionModule {}
