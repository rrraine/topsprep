import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma, Role, userSafeSelect } from '@topsprep/db';
import type { AuthSession } from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import {
  BCRYPT_SALT_ROUNDS,
  DEFAULT_REFRESH_TOKEN_EXPIRES_IN,
  DUMMY_BCRYPT_HASH,
} from './constants/auth.constant.js';
import type { LoginDto } from './dto/login.dto.js';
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
   * @description Verifies email/password credentials and issues a signed JWT session
   * (PREPCIT-SRS "Account Login" use case). Rejects both an unknown email and a Google-only
   * account (no password set) with the same generic error, and always runs bcrypt against
   * *some* hash so response timing can't reveal which emails are registered.
   * @param dto - Validated email/password login payload.
   */
  async login(dto: LoginDto): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    const passwordMatches = await bcrypt.compare(dto.password, user?.password ?? DUMMY_BCRYPT_HASH);

    if (!user || !user.password || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const safeUser: SafeUserRecord = {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    return this.issueSession(safeUser);
  }

  /**
   * @description Signs the access + refresh JWT pair for an already-authenticated user record.
   * @param user - The safe (password-excluded) user record to embed in the token payload.
   */
  private issueSession(user: SafeUserRecord): IssuedSession {
    const payload = { sub: user.id, role: user.role };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: (process.env.REFRESH_TOKEN_EXPIRES_IN ??
        DEFAULT_REFRESH_TOKEN_EXPIRES_IN) as JwtSignOptions['expiresIn'],
    });

    return { user, accessToken, refreshToken };
  }
}
