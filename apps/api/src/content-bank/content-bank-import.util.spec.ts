import { describe, expect, it } from 'vitest';
import { deterministicImportId } from './content-bank-import.util.js';

describe('deterministicImportId', () => {
  it('is stable for the same admin re-using the same key', () => {
    expect(deterministicImportId('admin-1', '17')).toBe(deterministicImportId('admin-1', '17'));
  });

  it('differs for a different key from the same admin', () => {
    expect(deterministicImportId('admin-1', '17')).not.toBe(deterministicImportId('admin-1', '18'));
  });

  it('differs for two admins using the identical key text, so their imports never collide', () => {
    expect(deterministicImportId('admin-1', '1')).not.toBe(deterministicImportId('admin-2', '1'));
  });

  it('looks like a UUID', () => {
    expect(deterministicImportId('admin-1', '17')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });
});
