import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { ApiErrorResponse } from '@topsprep/types';

/**
 * @description Final backstop for anything not already caught by a more specific filter (e.g.
 * `PrismaExceptionFilter`) or thrown as a deliberate `HttpException` somewhere in a
 * controller/service. Without this, an unexpected `Error` (a bug, a third-party throw that isn't
 * an `HttpException`) fell through to Nest's built-in default filter — safe (no stack trace
 * leaked) but shapeless and unlogged beyond Nest's own console output, with no way to add a
 * correlation id later. Registered globally in `main.ts`, *before*
 * `app.useGlobalFilters(new PrismaExceptionFilter())` — Nest checks global filters in reverse
 * registration order, so registering this one first means the Prisma filter is still tried first
 * for the Prisma error types it owns, and this one only runs when nothing more specific matched.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      // Already a deliberate, well-formed error (NotFoundException, ConflictException, Nest's
      // own ValidationPipe failures, etc.) — pass its status/body through unchanged.
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    const message = exception instanceof Error ? exception.message : String(exception);
    const stack = exception instanceof Error ? exception.stack : undefined;
    this.logger.error(`Unhandled exception: ${message}`, stack);

    const body: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }
}
