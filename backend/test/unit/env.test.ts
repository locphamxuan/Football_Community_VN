import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { TEST_ENV } from '../test-env.js';

describe('parseEnv', () => {
  it('accepts a complete environment and applies the default port', () => {
    expect(parseEnv(TEST_ENV)).toMatchObject({ PORT: 3000, PAYMENT_PROVIDER: 'fake' });
  });

  it.each(['DATABASE_URL', 'REDIS_URL', 'JWT_ACCESS_SECRET', 'PAYMENT_PROVIDER'])(
    'stops when %s is missing or empty',
    (key) => {
      expect(() => parseEnv({ ...TEST_ENV, [key]: undefined })).toThrow(key);
      expect(() => parseEnv({ ...TEST_ENV, [key]: '' })).toThrow(key);
    },
  );

  it('requires every payOS key when payOS is selected', () => {
    const env = { ...TEST_ENV, PAYMENT_PROVIDER: 'payos', PAYOS_CLIENT_ID: 'id' };
    expect(() => parseEnv(env)).toThrow('PAYOS_PAYOUT_CHECKSUM_KEY');
    expect(() => parseEnv(env)).not.toThrow('PAYOS_CLIENT_ID');
  });

  it('requires the Google key when Google Maps is selected', () => {
    expect(() => parseEnv({ ...TEST_ENV, MAPS_PROVIDER: 'google' })).toThrow('GOOGLE_MAPS_API_KEY');
  });

  it('rejects an encryption key that is not 32 bytes', () => {
    const short = Buffer.alloc(16).toString('base64');
    expect(() => parseEnv({ ...TEST_ENV, DATA_ENCRYPTION_KEY: short })).toThrow(
      'DATA_ENCRYPTION_KEY',
    );
  });

  it('rejects identical JWT secrets', () => {
    const env = { ...TEST_ENV, JWT_REFRESH_SECRET: TEST_ENV.JWT_ACCESS_SECRET };
    expect(() => parseEnv(env)).toThrow('JWT_REFRESH_SECRET');
  });

  it('names the variable but never prints the rejected value', () => {
    let message = '';
    try {
      parseEnv({ ...TEST_ENV, JWT_ACCESS_SECRET: 'leaked-secret' });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain('JWT_ACCESS_SECRET');
    expect(message).not.toContain('leaked-secret');
  });
});
