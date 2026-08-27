import { Controller, Get } from '@nestjs/common';

interface RootStatus {
  name: string;
  status: string;
}

interface HealthStatus {
  status: string;
  // Hardcoded on purpose (a plain structural proof, not runtime introspection of
  // AppModule) — keep this in sync with app.module.ts's `imports` array by hand.
  modules: string[];
}

@Controller()
export class AppController {
  @Get()
  getRoot(): RootStatus {
    return { name: 'topsprep-api', status: 'ok' };
  }

  @Get('health')
  getHealth(): HealthStatus {
    return {
      status: 'ok',
      modules: ['auth', 'content-bank', 'progress-sync', 'roadmap', 'student', 'admin'],
    };
  }
}
