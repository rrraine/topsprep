import { SetMetadata, type CustomDecorator } from '@nestjs/common';
import type { Role } from '@topsprep/types';

export const ROLES_KEY = 'roles';

/** Marks a route as restricted to the given role(s). Read by `RolesGuard`; has no effect unless
 * `RolesGuard` also runs on the route (and `JwtAuthGuard` before it, to populate `request.user`). */
export const Roles = (...roles: Role[]): CustomDecorator<string> => SetMetadata(ROLES_KEY, roles);
