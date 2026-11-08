/** The JSON body every error response in this API resolves to — whatever threw it: a built-in
 *  Nest exception, the `ValidationPipe`'s own DTO-validation failure, `PrismaExceptionFilter`, or
 *  the `GlobalExceptionFilter` backstop (see `apps/api/src/common/filters/`). `message` is a
 *  single string for most thrown exceptions, but an array of per-field constraint strings for a
 *  `ValidationPipe` failure (Nest's default `BadRequestException` body) — callers on the client
 *  side should handle both. `error` is Nest's short reason phrase (e.g. `"Not Found"`) and isn't
 *  set by `PrismaExceptionFilter`/`GlobalExceptionFilter`, which only ever set `statusCode` and
 *  `message`. */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}
