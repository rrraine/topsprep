import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '@topsprep/db';
import type { ApiErrorResponse } from '@topsprep/types';

interface MappedError {
  status: number;
  message: string;
}

// Only the Prisma error codes this codebase can actually hit today (see docs/DATA-MODEL.md for
// the schema's FK/unique constraints). An unlisted code still gets a safe generic 400 below —
// this map exists to give the handful of common cases a clearer status/message, not to be
// exhaustive over Prisma's ~40 documented codes.
const KNOWN_CODE_MAP: Record<string, MappedError> = {
  // Unique constraint violation (e.g. registering an email that already exists) — most call
  // sites that can hit this already have their own local try/catch for a more specific message
  // (see AuthService#register); this is the fallback for any that don't.
  P2002: { status: HttpStatus.CONFLICT, message: 'A record with this value already exists' },
  // Foreign key violation — a syntactically-valid id (already past ParseUUIDPipe) referencing a
  // row that doesn't exist, e.g. StartPracticeSessionDto.topicId (docs/TO-RESOLVE.md #31).
  P2003: { status: HttpStatus.BAD_REQUEST, message: 'A referenced record does not exist' },
  // Record required for an update/delete wasn't found.
  P2025: { status: HttpStatus.NOT_FOUND, message: 'The requested record was not found' },
};

const DEFAULT_ERROR: MappedError = {
  status: HttpStatus.BAD_REQUEST,
  message: 'The request could not be processed',
};

/**
 * @description Codebase-wide backstop for `CLAUDE.md`/`docs/CONVENTIONS.md`'s "never leak raw
 * Prisma/DB errors to the client" rule (docs/TO-RESOLVE.md #31) — before this, that convention
 * was only honored wherever a service author remembered a local try/catch (one existed, in
 * `AuthService#register`'s unique-email handling); every other unhandled
 * `PrismaClientKnownRequestError`/`PrismaClientValidationError` fell through to Nest's default
 * filter as an opaque 500 carrying the raw Prisma message (constraint/table/column names). This
 * doesn't replace a local try/catch that maps to a more specific, context-aware exception (e.g.
 * `ConflictException('An account with this email already exists')`) — it's the fallback for
 * whatever isn't caught closer to the call site. Registered globally in `main.ts`.
 */
@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): void {
    const response = host.switchToHttp().getResponse<Response>();
    const isKnownRequestError = exception instanceof Prisma.PrismaClientKnownRequestError;
    const mapped = (isKnownRequestError && KNOWN_CODE_MAP[exception.code]) || DEFAULT_ERROR;

    this.logger.error(
      `Unhandled Prisma error${isKnownRequestError ? ` (${exception.code})` : ''}: ${exception.message.split('\n').pop()?.trim()}`,
    );

    const body: ApiErrorResponse = { statusCode: mapped.status, message: mapped.message };
    response.status(mapped.status).json(body);
  }
}
