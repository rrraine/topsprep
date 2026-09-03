import { Module } from '@nestjs/common';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { DEFAULT_ACCESS_TOKEN_EXPIRES_IN } from './constants/auth.constant.js';
import { GoogleStrategy } from './strategies/google.strategy.js';
import { AppConfigModule, AppConfigService } from '../config/index.js';

@Module({
  imports: [
    PassportModule,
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
  providers: [AuthService, GoogleStrategy],
  exports: [AuthService],
})
export class AuthModule {}
