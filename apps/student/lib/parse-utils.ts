/**
 * @description Narrows an unknown value to `number`, falling back to `fallback` on any other
 * type (including `null`/`undefined`/`NaN`). Use when mapping a nested scalar field out of an
 * overview response, so a wrong-typed field from the backend degrades to its empty value instead
 * of reaching the UI as-is (e.g. a stray string breaking a percentage-width calculation).
 * @param value - The raw field value from a parsed JSON response body.
 * @param fallback - The value to use when `value` isn't a finite number.
 */
export function numberOrDefault(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * @description Narrows an unknown value to `number | null`, treating anything other than a
 * finite number (including `null`/`undefined`/`NaN`) as `null`.
 * @param value - The raw field value from a parsed JSON response body.
 */
export function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * @description Narrows an unknown value to `string | null`, treating anything other than a
 * string (including `null`/`undefined`) as `null`.
 * @param value - The raw field value from a parsed JSON response body.
 */
export function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/**
 * @description Narrows an unknown value to `boolean`, falling back to `fallback` for anything
 * other than a literal `true`/`false`.
 * @param value - The raw field value from a parsed JSON response body.
 * @param fallback - The value to use when `value` isn't a boolean.
 */
export function booleanOrDefault(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
