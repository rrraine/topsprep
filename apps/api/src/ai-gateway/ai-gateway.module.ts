import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { AiGatewayService } from './ai-gateway.service.js';

/**
 * @description Internal-only — no controller. The sole path through which the app calls the
 * external AI API (design rule #6); `student/` calls `AiGatewayService.explainItem` for per-item
 * explanations today, and `content-bank/` / `roadmap/` route their own AI use through this
 * service as those features land.
 */
@Module({
  imports: [AppConfigModule],
  providers: [AiGatewayService],
  exports: [AiGatewayService],
})
export class AiGatewayModule {}
