import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';

/** Extracts `request.user` (set by `JwtAuthGuard`) as a typed `AuthenticatedUser`. Only valid on
 * a route already guarded by `JwtAuthGuard` — elsewhere `request.user` is undefined. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user as AuthenticatedUser;
  },
);
