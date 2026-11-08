import { Module } from '@nestjs/common';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { GoogleOAuthRedirectFilter } from './filters/google-oauth-redirect.filter.js';
import { GoogleOAuthExchangeService } from './google-oauth-exchange.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { TokenRevocationService } from './token-revocation.service.js';
import { GoogleStrategy } from './strategies/google.strategy.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { AppConfigModule, AppConfigService } from '../config/index.js';
import { MailModule } from '../mail/index.js';
import { RedisModule } from '../redis/index.js';
import { SchoolModule } from '../school/index.js';

@Module({
  imports: [
    // Bare `PassportModule` never provides `AuthModuleOptions`, and `GoogleAuthGuard extends
    // AuthGuard('google') {}` has no constructor of its own — Nest reads a class's *own*
    // OPTIONAL_DEPS_METADATA (not inherited via the prototype chain), so the `@Optional()` on
    // the mixin's AuthModuleOptions param never reaches the subclass and Nest treats it as
    // required. `.register(...)` provides `AuthModuleOptions` for real, sidestepping that gap.
    // `session: false` matches the stateless (JWT + Redis) backend — no Passport session state.
    PassportModule.register({ session: false }),
    AppConfigModule,
    // Backs the JWT revocation list (logout / forced session invalidation), the forgot-password
    // reset-token handoff, and the email-verification token handoff — see
    // TokenRevocationService/PasswordResetService/EmailVerificationService and
    // docs/ARCHITECTURE.md §5/§9.
    RedisModule,
    // Sole path to the external email-sending API — PasswordResetService/EmailVerificationService's
    // tokens are Redis-only, but AuthService needs MailService to actually deliver the links.
    MailModule,
    // Resolves a profile update's school pick (id or raw typed name) into a `schoolId`.
    SchoolModule,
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
  providers: [
    AuthService,
    TokenRevocationService,
    PasswordResetService,
    EmailVerificationService,
    GoogleStrategy,
    JwtStrategy,
    GoogleOAuthExchangeService,
    GoogleOAuthRedirectFilter,
  ],
  // TokenRevocationService is exported so AdminModule (which imports AuthModule) can drive the
  // forced-session-invalidation endpoint through it.
  // PassportModule must also be re-exported: JwtAuthGuard/GoogleAuthGuard are `AuthGuard(...)`
  // mixins that depend on AuthModuleOptions, and `@UseGuards(...)` instantiates guards in the
  // *consuming* module's injector context (e.g. AdminModule, StudentModule) — not AuthModule's —
  // so that context needs AuthModuleOptions visible via its own import graph.
  exports: [AuthService, TokenRevocationService, PassportModule],
})
export class AuthModule {}
