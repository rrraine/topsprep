import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfigService } from './app-config.service.js';
import { validate } from './env.validation.js';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The monorepo root .env is the single source of truth (.env.example documents it).
      // Also checks apps/api's own dir first, since apps/api is run with apps/api as cwd
      // (`pnpm --filter api dev`/`test`) — '../../.env' from there resolves to the root file.
      envFilePath: ['.env', '../../.env'],
      validate,
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
