import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { RedisModule } from '../redis/index.js';
import { AiGatewayService } from './ai-gateway.service.js';
import { AiCallThrottleGuard } from './guards/ai-call-throttle.guard.js';

/**
 * @description Internal-only — no controller. The sole path through which the app calls the
 * external AI API (design rule #6); `content-bank/` (rubric grading) and `roadmap/` (roadmap
 * reason text) route their AI use through this service. Also exports `AiCallThrottleGuard`, the
 * per-account rate limit every AI Gateway-backed route should apply, so callers don't have to
 * reimplement it per route — currently unused (its one caller, `explain-item`, was dropped as
 * orphaned, see TO-RESOLVE #43), kept here for the next route that calls the AI Gateway directly.
 */
@Module({
  imports: [AppConfigModule, RedisModule],
  providers: [AiGatewayService, AiCallThrottleGuard],
  exports: [AiGatewayService, AiCallThrottleGuard],
})
export class AiGatewayModule {}
