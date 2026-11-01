import { Module } from '@nestjs/common';
import { AiGatewayModule } from '../ai-gateway/index.js';
import { ExecutionModule } from '../execution/index.js';
import { ContentBankService } from './content-bank.service.js';
import { GradingService } from './grading/grading.service.js';
import { PreAssessmentService } from './pre-assessment/pre-assessment.service.js';

/**
 * @description Owns the content bank and its answer keys. `GradingService` lives here because
 * grading is the one consumer of those keys — they never leave this module except as a
 * post-answer reveal. AI rubric scoring and Judge0 runs go through `ai-gateway/` and
 * `execution/` (design rule #6).
 */
@Module({
  imports: [AiGatewayModule, ExecutionModule],
  providers: [ContentBankService, GradingService, PreAssessmentService],
  exports: [ContentBankService, GradingService, PreAssessmentService],
})
export class ContentBankModule {}
