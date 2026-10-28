export { AuthModule } from './auth.module.js';
export { AuthService } from './auth.service.js';
export { TokenRevocationService } from './token-revocation.service.js';
export { JwtAuthGuard } from './guards/jwt-auth.guard.js';
export { RolesGuard } from './guards/roles.guard.js';
export { Roles } from './decorators/roles.decorator.js';
export { CurrentUser } from './decorators/current-user.decorator.js';
export type { AuthenticatedUser } from './interfaces/authenticated-user.interface.js';
export {
  PASSWORD_COMPLEXITY_MESSAGE,
  PASSWORD_COMPLEXITY_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './constants/auth.constant.js';
