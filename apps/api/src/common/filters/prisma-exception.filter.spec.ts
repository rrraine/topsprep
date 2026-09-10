import type { ArgumentsHost } from '@nestjs/common';
import { vi } from 'vitest';
import { Prisma } from '@topsprep/db';
import { PrismaExceptionFilter } from './prisma-exception.filter.js';

describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;
  let status: ReturnType<typeof vi.fn>;
  let json: ReturnType<typeof vi.fn>;
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new PrismaExceptionFilter();
    json = vi.fn();
    status = vi.fn(() => ({ json }));
    host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
  });

  const knownError = (
    code: string,
    message = 'Raw Prisma internals',
  ): Prisma.PrismaClientKnownRequestError =>
    new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: '7.10.0' });

  it('maps a unique-constraint violation (P2002) to 409 with a generic message', () => {
    filter.catch(knownError('P2002'), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'A record with this value already exists',
    });
  });

  it('maps a foreign-key violation (P2003) to 400 — a well-formed but nonexistent referenced id', () => {
    filter.catch(knownError('P2003'), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'A referenced record does not exist',
    });
  });

  it('maps a record-not-found error (P2025) to 404', () => {
    filter.catch(knownError('P2025'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      statusCode: 404,
      message: 'The requested record was not found',
    });
  });

  it('falls back to a generic 400 for an unmapped known-request error code', () => {
    filter.catch(knownError('P9999'), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'The request could not be processed',
    });
  });

  it('falls back to a generic 400 for a PrismaClientValidationError', () => {
    const error = new Prisma.PrismaClientValidationError('Raw Prisma internals', {
      clientVersion: '7.10.0',
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'The request could not be processed',
    });
  });

  it('never includes the raw Prisma error message in the response body', () => {
    filter.catch(
      knownError('P2003', 'Foreign key constraint failed on the field: `topicId`'),
      host,
    );

    const [[body]] = json.mock.calls;
    expect(JSON.stringify(body)).not.toContain('topicId');
    expect(JSON.stringify(body)).not.toContain('Foreign key constraint');
  });
});
