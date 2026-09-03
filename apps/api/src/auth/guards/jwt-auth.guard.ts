import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Rejects a request with 401 unless it carries a valid, unexpired access token. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
