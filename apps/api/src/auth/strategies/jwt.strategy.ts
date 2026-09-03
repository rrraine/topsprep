import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, type StrategyOptionsWithoutRequest } from 'passport-jwt';
import type { Role } from '@topsprep/types';
import { AppConfigService } from '../../config/app-config.service.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';

interface AccessTokenPayload {
  sub: string;
  role: Role;
}

/**
 * @description Verifies the `Authorization: Bearer <token>` access token against
 * `JWT_ACCESS_SECRET` (the same secret `AuthService.issueSession` signs with) and rejects an
 * expired token. `JwtAuthGuard` (`AuthGuard('jwt')`) runs this on every route it protects; the
 * `AuthenticatedUser` returned here becomes `request.user`.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(appConfig: AppConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: appConfig.jwtAccessSecret,
    } satisfies StrategyOptionsWithoutRequest);
  }

  validate(payload: AccessTokenPayload): AuthenticatedUser {
    return { id: payload.sub, role: payload.role };
  }
}
