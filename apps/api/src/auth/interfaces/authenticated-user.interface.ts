import type { Role } from '@topsprep/types';

/** Shape of `request.user` after `JwtAuthGuard` runs — decoded from the access token's payload. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
}
