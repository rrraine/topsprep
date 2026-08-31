import { Module } from '@nestjs/common';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AppConfigModule, AppConfigService } from '../config/index.js';

@Module({
  imports: [
    AppConfigModule,
    // Configures the access-token secret/expiry as JwtService's default; the refresh token
    // is signed with a different secret via an explicit `secret` override in AuthService, since
    // a refresh token must never double as a valid access token.
    JwtModule.registerAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtAccessSecret,
        signOptions: { expiresIn: config.jwtExpiresIn as JwtSignOptions['expiresIn'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
