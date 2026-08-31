import { ConflictException, Injectable } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma, Role, userSafeSelect } from '@topsprep/db';
import type { AuthSession } from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import { BCRYPT_SALT_ROUNDS } from './constants/auth.constant.js';
import type { RegisterDto } from './dto/register.dto.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

interface IssuedSession extends AuthSession {
  refreshToken: string;
}

type SafeUserRecord = Prisma.UserGetPayload<{ select: typeof userSafeSelect }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly appConfig: AppConfigService,
  ) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'auth', ready: true };
  }

  /**
   * @description Registers a new Student account with a bcrypt-hashed password and issues a
   * signed JWT session (PREPCIT-SRS "Account Registration" use case). Role is always hardcoded
   * to Student — this method never accepts or trusts a client-supplied role.
   * @param dto - Validated email/password registration payload.
   */
  async register(dto: RegisterDto): Promise<IssuedSession> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    let user: SafeUserRecord;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: passwordHash,
          role: Role.STUDENT,
        },
        select: userSafeSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }

    return this.issueSession(user);
  }

  /**
   * @description Signs the access + refresh JWT pair for an already-authenticated user record.
   * @param user - The safe (password-excluded) user record to embed in the token payload.
   */
  private issueSession(user: SafeUserRecord): IssuedSession {
    const payload = { sub: user.id, role: user.role };
    // Access token uses JwtModule's configured default secret/expiry (JWT_ACCESS_SECRET).
    const accessToken = this.jwtService.sign(payload);
    // Refresh token gets its own secret so it can never be presented as a valid access token.
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.appConfig.jwtRefreshSecret,
      expiresIn: this.appConfig.refreshTokenExpiresIn as JwtSignOptions['expiresIn'],
    });

    return { user, accessToken, refreshToken };
  }
}
