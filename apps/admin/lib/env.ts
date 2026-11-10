/**
 * @description Typed accessor for this app's public runtime configuration. Throws at import
 * time if a required `NEXT_PUBLIC_*` variable is missing, so misconfiguration fails at
 * build/boot rather than as a fetch to `undefined/api/v1/...` at request time.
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
  process.env.NEXT_PUBLIC_API_URL,
)}/api/v1`;

/** The Student app's origin — question images (`/question-images/…`) are served from its
 *  `public/` folder, so the admin panel has to load them from there, not from its own domain. */
export const STUDENT_APP_URL: string =
  process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';
