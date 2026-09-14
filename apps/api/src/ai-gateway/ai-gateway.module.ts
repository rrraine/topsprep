import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { RedisModule } from '../redis/index.js';
import { AiGatewayService } from './ai-gateway.service.js';
import { AiCallThrottleGuard } from './guards/ai-call-throttle.guard.js';

/**
 * @description Internal-only — no controller. The sole path through which the app calls the
 * external AI API (design rule #6); `student/` calls `AiGatewayService.explainItem` for per-item
 * explanations today, and `content-bank/` / `roadmap/` route their own AI use through this
 * service as those features land. Also exports `AiCallThrottleGuard`, the per-account rate limit
 * every AI Gateway-backed route should apply, so callers don't have to reimplement it per route.
 */
@Module({
  imports: [AppConfigModule, RedisModule],
  providers: [AiGatewayService, AiCallThrottleGuard],
  exports: [AiGatewayService, AiCallThrottleGuard],
})
export class AiGatewayModule {}
