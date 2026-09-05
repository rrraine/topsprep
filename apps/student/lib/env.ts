/**
 * @description Typed accessor for this app's public runtime configuration. Local development
 * defaults to the documented local NestJS API so the client can boot without a copied env file;
 * non-development builds still fail at startup when the API URL is missing.
 * @param name - The variable's name, used only for the error message.
 * @param value - The raw `process.env` value to check.
 */
function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Base URL of the NestJS backend's versioned API (apps/api), including the global `/api/v1`
 * prefix set in `apps/api/src/main.ts` — callers append only the route path (e.g. `/auth/login`).
 */
export const API_BASE_URL: string = `${requireEnv(
  'NEXT_PUBLIC_API_URL',
  process.env.NEXT_PUBLIC_API_URL ??
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3333' : undefined),
)}/api/v1`;
